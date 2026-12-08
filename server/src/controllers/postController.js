const Post = require('../models/Post');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { removeFile, sendStoredFile } = require('../utils/files');
const {
  getCourseOr404, canManage, assertCanView, courseMemberIds,
} = require('../utils/access');
const { emitToCourse } = require('../realtime/io');
const { notify } = require('../services/notify');

const PAGE_SIZE = 20;

const populatePost = (query) =>
  query
    .populate('author', 'name role')
    .populate('mentions', 'name')
    .populate('comments.author', 'name role')
    .populate('reactions.user', 'name');

const serializePost = (p) => {
  const obj = p.toObject();
  const { file, __v, ...rest } = obj;
  rest.fileUrl = file ? `/api/posts/${obj._id}/file` : null;
  return rest;
};

const loadPost = async (id) => {
  const post = await Post.findById(id);
  if (!post) throw httpError(404, 'Không tìm thấy bài đăng');
  const course = await getCourseOr404(post.course);
  return { post, course };
};

const publish = async (post, event) => {
  const full = await populatePost(Post.findById(post._id));
  const data = serializePost(full);
  emitToCourse(post.course, event, data);
  return data;
};

const snippet = (text, n = 120) => (text.length > n ? `${text.slice(0, n)}…` : text);

// mentions gửi lên dạng mảng hoặc chuỗi JSON / chuỗi cách nhau dấu phẩy (multipart)
const parseIds = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String);
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map(String);
  } catch {
    /* không phải JSON */
  }
  return String(value).split(',').map((s) => s.trim()).filter(Boolean);
};

// GET /api/courses/:courseId/posts?before=<ISO>  — bài ghim + bài mới nhất (phân trang theo thời gian)
exports.listPosts = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.courseId);
  await assertCanView(course, req.user);

  const filter = { course: course._id, pinned: false };
  if (req.query.before) {
    const before = new Date(req.query.before);
    if (Number.isNaN(before.getTime())) throw httpError(400, 'Tham số before không hợp lệ');
    filter.createdAt = { $lt: before };
  }

  const [pinned, posts] = await Promise.all([
    req.query.before ? [] : populatePost(Post.find({ course: course._id, pinned: true }).sort({ updatedAt: -1 })),
    populatePost(Post.find(filter).sort({ createdAt: -1 }).limit(PAGE_SIZE + 1)),
  ]);

  res.json({
    pinned: pinned.map(serializePost),
    posts: posts.slice(0, PAGE_SIZE).map(serializePost),
    hasMore: posts.length > PAGE_SIZE,
  });
});

// POST /api/courses/:courseId/posts  (multipart: content, isAnnouncement?, mentions?, file?)
exports.createPost = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.courseId);
  await assertCanView(course, req.user);
  const manage = canManage(course, req.user);

  const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
  if (!content) throw httpError(400, 'Vui lòng nhập nội dung bài đăng');

  const members = await courseMemberIds(course);
  const mentions = parseIds(req.body.mentions).filter((id) => members.includes(id));
  const isAnnouncement = manage && ['true', '1', true].includes(req.body.isAnnouncement);

  const post = await Post.create({
    course: course._id,
    author: req.user._id,
    content,
    isAnnouncement,
    mentions,
    ...(req.file ? { file: req.file.filename, fileName: req.file.originalname, fileSize: req.file.size } : {}),
  });

  const data = await publish(post, 'post:created');
  res.status(201).json(data);

  const link = `/courses/${course._id}?tab=posts`;
  if (mentions.length) {
    await notify(mentions, {
      type: 'mention', actor: req.user, link,
      title: `${req.user.name} đã nhắc đến bạn trong ${course.title}`, body: snippet(content),
    });
  }
  // Thông báo cho cả lớp khi giảng viên đăng bài / thông báo (bài của SV chỉ báo người được nhắc tên)
  if (manage) {
    const others = members.filter((id) => !mentions.includes(id));
    await notify(others, {
      type: 'post', actor: req.user, link,
      title: `${isAnnouncement ? 'Thông báo mới' : 'Bài đăng mới'} trong ${course.title}`, body: snippet(content),
    });
  }
});

// PUT /api/posts/:id  { content } — chỉ tác giả
exports.updatePost = asyncHandler(async (req, res) => {
  const { post } = await loadPost(req.params.id);
  if (String(post.author) !== String(req.user._id)) throw httpError(403, 'Chỉ tác giả mới sửa được bài đăng');
  const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
  if (!content) throw httpError(400, 'Vui lòng nhập nội dung bài đăng');
  post.content = content;
  await post.save();
  res.json(await publish(post, 'post:updated'));
});

// DELETE /api/posts/:id — tác giả, giảng viên phụ trách hoặc admin
exports.deletePost = asyncHandler(async (req, res) => {
  const { post, course } = await loadPost(req.params.id);
  if (String(post.author) !== String(req.user._id) && !canManage(course, req.user)) {
    throw httpError(403, 'Bạn không có quyền xóa bài đăng này');
  }
  removeFile(post.file);
  await post.deleteOne();
  emitToCourse(course._id, 'post:deleted', { _id: String(post._id) });
  res.json({ message: 'Đã xóa bài đăng' });
});

// PATCH /api/posts/:id/pin — ghim / bỏ ghim (giảng viên phụ trách, admin)
exports.togglePin = asyncHandler(async (req, res) => {
  const { post, course } = await loadPost(req.params.id);
  if (!canManage(course, req.user)) throw httpError(403, 'Chỉ giảng viên phụ trách mới ghim được bài');
  post.pinned = !post.pinned;
  await post.save();
  res.json(await publish(post, 'post:updated'));
});

// POST /api/posts/:id/reactions { type } — bấm lại cùng loại để bỏ
exports.react = asyncHandler(async (req, res) => {
  const { post, course } = await loadPost(req.params.id);
  await assertCanView(course, req.user);
  const { type } = req.body;
  if (!Post.REACTIONS.includes(type)) throw httpError(400, 'Loại cảm xúc không hợp lệ');

  const uid = String(req.user._id);
  const existing = post.reactions.find((r) => String(r.user) === uid);
  if (existing && existing.type === type) {
    post.reactions = post.reactions.filter((r) => String(r.user) !== uid);
  } else if (existing) {
    existing.type = type;
  } else {
    post.reactions.push({ user: req.user._id, type });
  }
  await post.save();
  res.json(await publish(post, 'post:updated'));
});

// POST /api/posts/:id/comments { content }
exports.addComment = asyncHandler(async (req, res) => {
  const { post, course } = await loadPost(req.params.id);
  await assertCanView(course, req.user);
  const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
  if (!content) throw httpError(400, 'Vui lòng nhập bình luận');

  post.comments.push({ author: req.user._id, content });
  await post.save();
  const data = await publish(post, 'post:updated');
  res.status(201).json(data);

  await notify([post.author], {
    type: 'comment', actor: req.user, link: `/courses/${course._id}?tab=posts`,
    title: `${req.user.name} đã bình luận bài đăng của bạn trong ${course.title}`, body: snippet(content),
  });
});

// DELETE /api/posts/:id/comments/:cid — tác giả bình luận, giảng viên phụ trách hoặc admin
exports.deleteComment = asyncHandler(async (req, res) => {
  const { post, course } = await loadPost(req.params.id);
  const comment = post.comments.id(req.params.cid);
  if (!comment) throw httpError(404, 'Không tìm thấy bình luận');
  if (String(comment.author) !== String(req.user._id) && !canManage(course, req.user)) {
    throw httpError(403, 'Bạn không có quyền xóa bình luận này');
  }
  comment.deleteOne();
  await post.save();
  res.json(await publish(post, 'post:updated'));
});

// GET /api/posts/:id/file
exports.downloadFile = asyncHandler(async (req, res) => {
  const { post, course } = await loadPost(req.params.id);
  await assertCanView(course, req.user);
  if (!post.file) throw httpError(404, 'Bài đăng không có file đính kèm');
  sendStoredFile(res, post.file, post.fileName);
});
