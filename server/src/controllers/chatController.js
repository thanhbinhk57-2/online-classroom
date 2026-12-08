const path = require('path');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { sendStoredFile } = require('../utils/files');
const { emitToUsers, isOnline } = require('../realtime/io');

const PAGE_SIZE = 30;
const IMAGE_EXT = ['.png', '.jpg', '.jpeg'];

/* Danh bạ: người dùng có học / dạy chung ít nhất một lớp, cộng với quản trị viên.
 * Admin liên hệ được với mọi người. */
async function contactIds(user) {
  const me = String(user._id);
  if (user.role === 'admin') {
    const all = await User.find({ _id: { $ne: user._id }, isActive: true }).distinct('_id');
    return new Set(all.map(String));
  }
  const [taught, enrolledIn, admins] = await Promise.all([
    Course.find({ teacher: user._id }).distinct('_id'),
    Enrollment.find({ student: user._id }).distinct('course'),
    User.find({ role: 'admin', isActive: true }).distinct('_id'),
  ]);
  const [students, teachers] = await Promise.all([
    Enrollment.find({ course: { $in: [...taught, ...enrolledIn] } }).distinct('student'),
    Course.find({ _id: { $in: enrolledIn } }).distinct('teacher'),
  ]);
  const ids = new Set([...students, ...teachers, ...admins].map(String));
  ids.delete(me);
  return ids;
}

const serializeMessage = (m) => {
  const obj = m.toObject ? m.toObject() : { ...m };
  const { file, __v, ...rest } = obj;
  rest.fileUrl = file ? `/api/chat/messages/${obj._id}/file` : null;
  rest.isImage = Boolean(file && IMAGE_EXT.includes(path.extname(obj.fileName || file).toLowerCase()));
  return rest;
};

const populateConv = (query) => query.populate('members.user', 'name email role');

async function serializeConversation(conv, userId) {
  const obj = conv.toObject();
  const me = obj.members.find((m) => String(m.user?._id || m.user) === String(userId));
  const unread = await Message.countDocuments({
    conversation: conv._id,
    sender: { $ne: userId },
    ...(me?.lastReadAt ? { createdAt: { $gt: me.lastReadAt } } : {}),
  });
  return {
    _id: obj._id,
    type: obj.type,
    name: obj.name,
    members: obj.members
      .filter((m) => m.user)
      .map((m) => ({ ...m.user, lastReadAt: m.lastReadAt, online: isOnline(m.user._id) })),
    lastMessage: obj.lastMessage?.at ? obj.lastMessage : null,
    updatedAt: obj.updatedAt,
    unread,
  };
}

const loadConversation = async (id, user) => {
  const conv = await Conversation.findOne({ _id: id, 'members.user': user._id });
  if (!conv) throw httpError(404, 'Không tìm thấy cuộc trò chuyện');
  return conv;
};

const memberIds = (conv) => conv.members.map((m) => String(m.user?._id || m.user));

// GET /api/chat/contacts
exports.contacts = asyncHandler(async (req, res) => {
  const ids = await contactIds(req.user);
  const users = await User.find({ _id: { $in: [...ids] }, isActive: true }).select('name email role').sort({ name: 1 });
  res.json(users.map((u) => ({ ...u.toObject(), online: isOnline(u._id) })));
});

// GET /api/chat/conversations
exports.listConversations = asyncHandler(async (req, res) => {
  const convs = await populateConv(Conversation.find({ 'members.user': req.user._id }).sort({ updatedAt: -1 }));
  res.json(await Promise.all(convs.map((c) => serializeConversation(c, req.user._id))));
});

// GET /api/chat/unread — tổng số tin chưa đọc (badge trên thanh điều hướng)
exports.unreadTotal = asyncHandler(async (req, res) => {
  const convs = await Conversation.find({ 'members.user': req.user._id }).select('members');
  const counts = await Promise.all(convs.map((c) => {
    const me = c.members.find((m) => String(m.user) === String(req.user._id));
    return Message.countDocuments({
      conversation: c._id,
      sender: { $ne: req.user._id },
      ...(me?.lastReadAt ? { createdAt: { $gt: me.lastReadAt } } : {}),
    });
  }));
  res.json({ unread: counts.reduce((a, b) => a + b, 0) });
});

// POST /api/chat/conversations  { userIds: [...], name? } — 1 người = chat 1-1 (dùng lại nếu đã có)
exports.createConversation = asyncHandler(async (req, res) => {
  const me = String(req.user._id);
  const userIds = [...new Set((Array.isArray(req.body.userIds) ? req.body.userIds : []).map(String))].filter((id) => id !== me);
  if (!userIds.length) throw httpError(400, 'Hãy chọn ít nhất một người');

  const contacts = await contactIds(req.user);
  if (userIds.some((id) => !contacts.has(id))) {
    throw httpError(403, 'Chỉ nhắn được với người học / dạy chung lớp');
  }

  let conv;
  let created = false;
  if (userIds.length === 1 && !req.body.name) {
    const directKey = [me, userIds[0]].sort().join(':');
    conv = await Conversation.findOne({ directKey });
    if (!conv) {
      try {
        conv = await Conversation.create({
          type: 'direct', directKey, createdBy: me, members: [{ user: me }, { user: userIds[0] }],
        });
        created = true;
      } catch (err) {
        if (err.code !== 11000) throw err;
        conv = await Conversation.findOne({ directKey }); // tạo đồng thời từ 2 phía
      }
    }
  } else {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name) throw httpError(400, 'Vui lòng đặt tên nhóm');
    conv = await Conversation.create({
      type: 'group', name, createdBy: me, members: [me, ...userIds].map((user) => ({ user })),
    });
    created = true;
  }

  const full = await populateConv(Conversation.findById(conv._id));
  if (created) {
    const others = memberIds(full).filter((id) => id !== me);
    others.forEach(async (id) => emitToUsers([id], 'chat:conversation', await serializeConversation(full, id)));
  }
  res.status(created ? 201 : 200).json(await serializeConversation(full, me));
});

// GET /api/chat/conversations/:id/messages?before=<ISO>
exports.listMessages = asyncHandler(async (req, res) => {
  const conv = await loadConversation(req.params.id, req.user);
  const filter = { conversation: conv._id };
  if (req.query.before) {
    const before = new Date(req.query.before);
    if (Number.isNaN(before.getTime())) throw httpError(400, 'Tham số before không hợp lệ');
    filter.createdAt = { $lt: before };
  }
  const messages = await Message.find(filter)
    .sort({ createdAt: -1 })
    .limit(PAGE_SIZE + 1)
    .populate('sender', 'name role');
  res.json({
    messages: messages.slice(0, PAGE_SIZE).reverse().map(serializeMessage),
    hasMore: messages.length > PAGE_SIZE,
  });
});

// POST /api/chat/conversations/:id/messages  (multipart: text?, file?)
exports.sendMessage = asyncHandler(async (req, res) => {
  const conv = await loadConversation(req.params.id, req.user);
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  if (!text && !req.file) throw httpError(400, 'Tin nhắn trống');

  const message = await Message.create({
    conversation: conv._id,
    sender: req.user._id,
    text,
    ...(req.file ? { file: req.file.filename, fileName: req.file.originalname, fileSize: req.file.size } : {}),
  });

  const now = message.createdAt;
  conv.lastMessage = { text: text || `📎 ${req.file.originalname}`, sender: req.user._id, at: now };
  const me = conv.members.find((m) => String(m.user) === String(req.user._id));
  me.lastReadAt = now;
  await conv.save();

  await message.populate('sender', 'name role');
  const data = serializeMessage(message);
  emitToUsers(memberIds(conv), 'chat:message', {
    conversationId: String(conv._id),
    message: data,
    lastMessage: { text: conv.lastMessage.text, sender: req.user._id, at: now },
  });
  res.status(201).json(data);
});

// POST /api/chat/conversations/:id/read — đánh dấu đã xem tới hiện tại
exports.markRead = asyncHandler(async (req, res) => {
  const conv = await loadConversation(req.params.id, req.user);
  const at = new Date();
  await Conversation.updateOne(
    { _id: conv._id, 'members.user': req.user._id },
    { $set: { 'members.$.lastReadAt': at } },
    { timestamps: false } // không đẩy cuộc trò chuyện lên đầu danh sách chỉ vì đã đọc
  );
  emitToUsers(memberIds(conv), 'chat:read', { conversationId: String(conv._id), userId: String(req.user._id), at });
  res.json({ at });
});

// GET /api/chat/messages/:id/file — chỉ thành viên cuộc trò chuyện
exports.downloadFile = asyncHandler(async (req, res) => {
  const message = await Message.findById(req.params.id);
  if (!message || !message.file) throw httpError(404, 'Không tìm thấy file');
  await loadConversation(message.conversation, req.user);
  sendStoredFile(res, message.file, message.fileName);
});
