/* Tìm kiếm toàn cục (giống ô Search trên thanh tiêu đề Teams):
 * lớp học, bài đăng, tin nhắn, file và mọi người — chỉ trong phạm vi người dùng được xem.
 */
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Post = require('../models/Post');
const Channel = require('../models/Channel');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { vnRegex } = require('../utils/text');
const { contactIds } = require('./chatController');
const { isOnline } = require('../realtime/io');

const LIMIT = 8;

const snippetAround = (text = '', rx, n = 160) => {
  const m = rx.exec(text);
  if (!m || text.length <= n) return text.slice(0, n) + (text.length > n ? '…' : '');
  const start = Math.max(0, m.index - 50);
  return `${start ? '…' : ''}${text.slice(start, start + n)}${start + n < text.length ? '…' : ''}`;
};

// Các lớp người dùng là thành viên (admin: mọi lớp)
async function myCourseIds(user) {
  if (user.role === 'admin') return Course.find().distinct('_id');
  if (user.role === 'teacher') return Course.find({ teacher: user._id }).distinct('_id');
  return Enrollment.find({ student: user._id }).distinct('course');
}

// GET /api/search?q=
exports.search = asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q.length < 2) throw httpError(400, 'Nhập ít nhất 2 ký tự để tìm kiếm');
  if (q.length > 100) throw httpError(400, 'Từ khóa quá dài');
  const rx = vnRegex(q);

  const courseIds = await myCourseIds(req.user);
  const convIds = await Conversation.find({ 'members.user': req.user._id }).distinct('_id');

  const [courses, posts, messages, materialCourses, contacts] = await Promise.all([
    // Lớp của tôi + lớp đang mở ghi danh
    Course.find({ $and: [{ $or: [{ _id: { $in: courseIds } }, { isOpen: true }] }, { $or: [{ title: rx }, { description: rx }] }] })
      .select('title description isOpen teacher')
      .populate('teacher', 'name')
      .limit(LIMIT),
    Post.find({ course: { $in: courseIds }, $or: [{ content: rx }, { 'comments.content': rx }, { fileName: rx }] })
      .sort({ createdAt: -1 })
      .limit(LIMIT * 2)
      .select('content course channel author createdAt fileName fileSize comments.content')
      .populate('author', 'name avatar'),
    Message.find({ conversation: { $in: convIds }, deletedAt: null, $or: [{ text: rx }, { fileName: rx }] })
      .sort({ createdAt: -1 })
      .limit(LIMIT * 2)
      .select('text conversation sender createdAt fileName fileSize kind')
      .populate('sender', 'name avatar'),
    Course.find({ _id: { $in: courseIds }, materials: { $elemMatch: { $or: [{ fileName: rx }, { title: rx }] } } })
      .select('title materials'),
    contactIds(req.user),
  ]);

  const people = await User.find({ _id: { $in: [...contacts] }, isActive: true, $or: [{ name: rx }, { email: rx }] })
    .select('name email role avatar')
    .limit(LIMIT);

  // Tên lớp / kênh / cuộc trò chuyện để hiển thị ngữ cảnh kết quả
  const [courseTitles, channels, convs] = await Promise.all([
    Course.find({ _id: { $in: [...new Set(posts.map((p) => String(p.course)))] } }).select('title'),
    Channel.find({ _id: { $in: posts.map((p) => p.channel).filter(Boolean) } }).select('name isGeneral'),
    Conversation.find({ _id: { $in: [...new Set(messages.map((m) => String(m.conversation)))] } })
      .select('type name members.user')
      .populate('members.user', 'name'),
  ]);
  const titleOf = new Map(courseTitles.map((c) => [String(c._id), c.title]));
  const channelOf = new Map(channels.map((c) => [String(c._id), c]));
  const convOf = new Map(convs.map((c) => [String(c._id), c]));
  const convTitle = (c) => {
    if (!c) return 'Cuộc trò chuyện';
    if (c.type === 'group') return c.name;
    const other = c.members.find((m) => m.user && String(m.user._id) !== String(req.user._id));
    return other?.user?.name || 'Cuộc trò chuyện';
  };

  const postLink = (p) => `/courses/${p.course}?tab=posts${p.channel ? `&ch=${p.channel}` : ''}`;
  const postWhere = (p) => {
    const ch = channelOf.get(String(p.channel));
    return `${titleOf.get(String(p.course)) || 'Lớp học'}${ch && !ch.isGeneral ? ` › ${ch.name}` : ''}`;
  };

  const files = [
    ...materialCourses.flatMap((c) => c.materials
      .filter((m) => m.type === 'pdf' && m.file && (rx.test(m.fileName || '') || rx.test(m.title)))
      .map((m) => ({
        _id: String(m._id), name: m.fileName || m.title, size: m.fileSize, where: `${c.title} › Tài liệu`,
        url: `/api/courses/${c._id}/materials/${m._id}/download`, link: `/courses/${c._id}?tab=files`, createdAt: m.createdAt,
      }))),
    ...posts.filter((p) => p.fileName && rx.test(p.fileName)).map((p) => ({
      _id: String(p._id), name: p.fileName, size: p.fileSize, where: postWhere(p),
      url: `/api/posts/${p._id}/file`, link: postLink(p), createdAt: p.createdAt,
    })),
    ...messages.filter((m) => m.fileName && rx.test(m.fileName)).map((m) => ({
      _id: String(m._id), name: m.fileName, size: m.fileSize, where: `Chat › ${convTitle(convOf.get(String(m.conversation)))}`,
      url: `/api/chat/messages/${m._id}/file`, link: `/chat?c=${m.conversation}`, createdAt: m.createdAt,
    })),
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, LIMIT);

  res.json({
    query: q,
    courses: courses.map((c) => ({
      _id: c._id, title: c.title, description: snippetAround(c.description, rx, 120), teacher: c.teacher?.name,
      member: courseIds.some((id) => String(id) === String(c._id)),
    })),
    posts: posts.filter((p) => rx.test(p.content) || p.comments.some((cm) => rx.test(cm.content))).slice(0, LIMIT).map((p) => {
      const inBody = rx.test(p.content);
      const comment = !inBody && p.comments.find((cm) => rx.test(cm.content));
      return {
        _id: p._id,
        author: p.author,
        text: snippetAround(inBody ? p.content : comment.content, rx),
        inComment: !inBody,
        where: postWhere(p),
        link: postLink(p),
        createdAt: p.createdAt,
      };
    }),
    messages: messages.filter((m) => m.text && rx.test(m.text)).slice(0, LIMIT).map((m) => ({
      _id: m._id,
      sender: m.sender,
      text: snippetAround(m.text, rx),
      where: convTitle(convOf.get(String(m.conversation))),
      link: `/chat?c=${m.conversation}`,
      createdAt: m.createdAt,
    })),
    files,
    people: people.map((u) => ({ ...u.toObject(), online: isOnline(u._id) })),
  });
});
