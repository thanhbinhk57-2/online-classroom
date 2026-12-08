const Channel = require('../models/Channel');
const Post = require('../models/Post');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { removeFile } = require('../utils/files');
const { getCourseOr404, assertManage, assertCanView } = require('../utils/access');
const { emitToCourse } = require('../realtime/io');

const GENERAL_NAME = 'Chung';

/* Lấy (hoặc tạo) kênh Chung của lớp. Lần đầu tạo thì chuyển các bài đăng cũ (chưa có kênh) vào đây,
 * nên dữ liệu từ trước khi có tính năng kênh vẫn hiện đầy đủ. */
async function ensureGeneral(courseId) {
  let general = await Channel.findOne({ course: courseId, isGeneral: true });
  if (general) return general;
  try {
    general = await Channel.create({
      course: courseId, name: GENERAL_NAME, isGeneral: true, description: 'Kênh chung của cả lớp',
    });
  } catch (err) {
    if (err.code !== 11000) throw err;
    return Channel.findOne({ course: courseId, isGeneral: true }); // tạo đồng thời từ 2 request
  }
  await Post.updateMany({ course: courseId, channel: null }, { $set: { channel: general._id } }, { timestamps: false });
  return general;
}

// Kênh hợp lệ của lớp; không truyền id thì trả về kênh Chung
async function resolveChannel(course, channelId) {
  if (!channelId) return ensureGeneral(course._id);
  const channel = await Channel.findOne({ _id: channelId, course: course._id });
  if (!channel) throw httpError(404, 'Không tìm thấy kênh trong lớp này');
  return channel;
}

const serialize = (c, postCount) => {
  const { __v, ...rest } = c.toObject();
  return postCount === undefined ? rest : { ...rest, postCount };
};

const cleanName = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');

// GET /api/courses/:courseId/channels
exports.listChannels = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.courseId);
  await assertCanView(course, req.user);
  await ensureGeneral(course._id);

  const [channels, counts] = await Promise.all([
    Channel.find({ course: course._id }).sort({ isGeneral: -1, name: 1 }).collation({ locale: 'vi' }),
    Post.aggregate([{ $match: { course: course._id } }, { $group: { _id: '$channel', n: { $sum: 1 } } }]),
  ]);
  const countOf = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json(channels.map((c) => serialize(c, countOf.get(String(c._id)) || 0)));
});

// POST /api/courses/:courseId/channels { name, description }
exports.createChannel = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.courseId);
  assertManage(course, req.user);
  await ensureGeneral(course._id);

  const name = cleanName(req.body.name);
  if (!name) throw httpError(400, 'Vui lòng nhập tên kênh');
  if (await Channel.exists({ course: course._id, name }).collation({ locale: 'vi', strength: 2 })) {
    throw httpError(409, 'Lớp đã có kênh trùng tên');
  }

  const channel = await Channel.create({
    course: course._id, name, description: req.body.description, createdBy: req.user._id,
  });
  const data = serialize(channel, 0);
  emitToCourse(course._id, 'channel:created', data);
  res.status(201).json(data);
});

// PUT /api/channels/:id { name?, description? } — kênh Chung chỉ đổi được mô tả
exports.updateChannel = asyncHandler(async (req, res) => {
  const channel = await Channel.findById(req.params.id);
  if (!channel) throw httpError(404, 'Không tìm thấy kênh');
  const course = await getCourseOr404(channel.course);
  assertManage(course, req.user);

  if (req.body.name !== undefined && !channel.isGeneral) {
    const name = cleanName(req.body.name);
    if (!name) throw httpError(400, 'Vui lòng nhập tên kênh');
    const dup = await Channel.exists({ course: course._id, name, _id: { $ne: channel._id } })
      .collation({ locale: 'vi', strength: 2 });
    if (dup) throw httpError(409, 'Lớp đã có kênh trùng tên');
    channel.name = name;
  }
  if (req.body.description !== undefined) channel.description = req.body.description;
  await channel.save();

  const data = serialize(channel);
  emitToCourse(course._id, 'channel:updated', data);
  res.json(data);
});

// DELETE /api/channels/:id — xóa kênh cùng toàn bộ bài đăng trong kênh (không xóa được kênh Chung)
exports.deleteChannel = asyncHandler(async (req, res) => {
  const channel = await Channel.findById(req.params.id);
  if (!channel) throw httpError(404, 'Không tìm thấy kênh');
  const course = await getCourseOr404(channel.course);
  assertManage(course, req.user);
  if (channel.isGeneral) throw httpError(400, 'Không thể xóa kênh Chung');

  const posts = await Post.find({ channel: channel._id }).select('file');
  posts.forEach((p) => removeFile(p.file));
  await Post.deleteMany({ channel: channel._id });
  await channel.deleteOne();

  emitToCourse(course._id, 'channel:deleted', { _id: String(channel._id) });
  res.json({ message: 'Đã xóa kênh' });
});

exports.ensureGeneral = ensureGeneral;
exports.resolveChannel = resolveChannel;
