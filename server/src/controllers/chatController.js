const path = require('path');
const crypto = require('crypto');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { sendStoredFile, removeFile } = require('../utils/files');
const { parseIds } = require('../utils/ids');
const { emitToUsers, isOnline } = require('../realtime/io');
const { notify } = require('../services/notify');

const PAGE_SIZE = 30;
const IMAGE_EXT = ['.png', '.jpg', '.jpeg'];
const JITSI_DOMAIN = () => process.env.JITSI_DOMAIN || 'meet.jit.si';
// Bấm gọi trong vòng 2 phút sau cuộc gọi trước thì coi là tham gia cùng cuộc gọi, không đổ chuông lại
const CALL_DEDUPE_MS = 2 * 60 * 1000;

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

const snippet = (text = '', n = 120) => (text.length > n ? `${text.slice(0, n)}…` : text);

// Dòng xem trước của tin nhắn (danh sách cuộc trò chuyện, tin được trả lời)
const preview = (m) => {
  if (m.deletedAt) return 'Tin nhắn đã được thu hồi';
  if (m.kind === 'call') return '📞 Cuộc gọi video';
  return m.text || (m.fileName ? `📎 ${m.fileName}` : '');
};

const serializeMessage = (m) => {
  const obj = m.toObject ? m.toObject() : { ...m };
  const { file, __v, ...rest } = obj;
  if (obj.deletedAt) {
    return {
      ...rest, text: '', fileName: null, fileSize: null, fileUrl: null, isImage: false, reactions: [], mentions: [], replyTo: null,
    };
  }
  rest.fileUrl = file ? `/api/chat/messages/${obj._id}/file` : null;
  rest.isImage = Boolean(file && IMAGE_EXT.includes(path.extname(obj.fileName || file).toLowerCase()));
  if (obj.replyTo && obj.replyTo._id) {
    rest.replyTo = {
      _id: obj.replyTo._id,
      sender: obj.replyTo.sender ? { _id: obj.replyTo.sender._id, name: obj.replyTo.sender.name } : null,
      text: snippet(preview(obj.replyTo), 150),
      deleted: Boolean(obj.replyTo.deletedAt),
    };
  } else {
    rest.replyTo = null;
  }
  return rest;
};

const MESSAGE_POPULATE = [
  { path: 'sender', select: 'name role avatar' },
  { path: 'replyTo', select: 'sender text fileName deletedAt kind', populate: { path: 'sender', select: 'name' } },
  { path: 'mentions', select: 'name' },
  { path: 'reactions.user', select: 'name' },
];

const populateConv = (query) => query.populate('members.user', 'name email role avatar statusMessage');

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

const loadConversation = async (id, user, select) => {
  const query = Conversation.findOne({ _id: id, 'members.user': user._id });
  if (select) query.select(select);
  const conv = await query;
  if (!conv) throw httpError(404, 'Không tìm thấy cuộc trò chuyện');
  return conv;
};

const memberIds = (conv) => conv.members.map((m) => String(m.user?._id || m.user));

// Tin nhắn + cuộc trò chuyện chứa nó (người gọi phải là thành viên)
const loadMessage = async (id, user) => {
  const message = await Message.findById(id);
  if (!message) throw httpError(404, 'Không tìm thấy tin nhắn');
  const conv = await loadConversation(message.conversation, user);
  return { message, conv };
};

// Sửa / thu hồi tin cuối cùng thì cập nhật luôn dòng xem trước của cuộc trò chuyện
const syncLastMessage = async (conv, message) => {
  if (!conv.lastMessage?.at || conv.lastMessage.at.getTime() !== message.createdAt.getTime()) return null;
  conv.lastMessage.text = preview(message);
  await conv.save({ timestamps: false });
  return conv.lastMessage;
};

const broadcastUpdated = async (conv, message) => {
  await message.populate(MESSAGE_POPULATE);
  const data = serializeMessage(message);
  const lastMessage = await syncLastMessage(conv, message);
  emitToUsers(memberIds(conv), 'chat:message:updated', { conversationId: String(conv._id), message: data, lastMessage });
  return data;
};

// GET /api/chat/contacts
exports.contacts = asyncHandler(async (req, res) => {
  const ids = await contactIds(req.user);
  const users = await User.find({ _id: { $in: [...ids] }, isActive: true }).select('name email role avatar statusMessage').sort({ name: 1 });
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
    .populate(MESSAGE_POPULATE);
  res.json({
    messages: messages.slice(0, PAGE_SIZE).reverse().map(serializeMessage),
    hasMore: messages.length > PAGE_SIZE,
  });
});

// Tạo tin nhắn, cập nhật cuộc trò chuyện và đẩy realtime cho các thành viên
async function postMessage(conv, sender, fields) {
  const message = await Message.create({ conversation: conv._id, sender: sender._id, ...fields });
  const now = message.createdAt;
  conv.lastMessage = { text: preview(message), sender: sender._id, at: now };
  const me = conv.members.find((m) => String(m.user) === String(sender._id));
  if (me) me.lastReadAt = now;
  await conv.save();

  await message.populate(MESSAGE_POPULATE);
  const data = serializeMessage(message);
  emitToUsers(memberIds(conv), 'chat:message', {
    conversationId: String(conv._id),
    message: data,
    lastMessage: { text: conv.lastMessage.text, sender: sender._id, at: now },
  });
  return data;
}

// POST /api/chat/conversations/:id/messages  (multipart: text?, file?, replyTo?, mentions?)
exports.sendMessage = asyncHandler(async (req, res) => {
  const conv = await loadConversation(req.params.id, req.user);
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  if (!text && !req.file) throw httpError(400, 'Tin nhắn trống');

  let replyTo = null;
  if (req.body.replyTo) {
    const original = await Message.findOne({ _id: req.body.replyTo, conversation: conv._id }).select('_id');
    if (!original) throw httpError(400, 'Tin nhắn được trả lời không thuộc cuộc trò chuyện này');
    replyTo = original._id;
  }
  const members = memberIds(conv);
  const me = String(req.user._id);
  const mentions = [...new Set(parseIds(req.body.mentions))].filter((id) => id !== me && members.includes(id));

  const data = await postMessage(conv, req.user, {
    text,
    replyTo,
    mentions,
    ...(req.file ? { file: req.file.filename, fileName: req.file.originalname, fileSize: req.file.size } : {}),
  });
  res.status(201).json(data);

  if (mentions.length) {
    const where = conv.type === 'group' ? `nhóm ${conv.name}` : 'cuộc trò chuyện';
    await notify(mentions, {
      type: 'mention', actor: req.user, link: `/chat?c=${conv._id}`,
      title: `${req.user.name} đã nhắc đến bạn trong ${where}`, body: snippet(text),
    });
  }
});

// PUT /api/chat/messages/:id { text } — chỉ người gửi, tin chưa thu hồi
exports.editMessage = asyncHandler(async (req, res) => {
  const { message, conv } = await loadMessage(req.params.id, req.user);
  if (String(message.sender) !== String(req.user._id)) throw httpError(403, 'Chỉ người gửi mới sửa được tin nhắn');
  if (message.deletedAt) throw httpError(400, 'Tin nhắn đã được thu hồi');
  if (message.kind !== 'text') throw httpError(400, 'Không sửa được tin nhắn hệ thống');

  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  if (!text && !message.file) throw httpError(400, 'Tin nhắn trống');
  if (text === message.text) return res.json(serializeMessage(await message.populate(MESSAGE_POPULATE)));

  message.text = text;
  message.editedAt = new Date();
  await message.save();
  res.json(await broadcastUpdated(conv, message));
});

// DELETE /api/chat/messages/:id — thu hồi (chỉ người gửi): xóa nội dung, file; giữ dấu vết trong luồng
exports.recallMessage = asyncHandler(async (req, res) => {
  const { message, conv } = await loadMessage(req.params.id, req.user);
  if (String(message.sender) !== String(req.user._id)) throw httpError(403, 'Chỉ người gửi mới thu hồi được tin nhắn');
  if (message.deletedAt) throw httpError(400, 'Tin nhắn đã được thu hồi');

  removeFile(message.file);
  message.set({
    text: '', file: undefined, fileName: undefined, fileSize: undefined, reactions: [], mentions: [], deletedAt: new Date(),
  });
  await message.save();
  res.json(await broadcastUpdated(conv, message));
});

// POST /api/chat/messages/:id/reactions { type } — bấm lại cùng loại để bỏ
exports.reactMessage = asyncHandler(async (req, res) => {
  const { message, conv } = await loadMessage(req.params.id, req.user);
  if (message.deletedAt) throw httpError(400, 'Tin nhắn đã được thu hồi');
  const { type } = req.body;
  if (!Message.REACTIONS.includes(type)) throw httpError(400, 'Loại cảm xúc không hợp lệ');

  const uid = String(req.user._id);
  const existing = message.reactions.find((r) => String(r.user) === uid);
  if (existing && existing.type === type) {
    message.reactions = message.reactions.filter((r) => String(r.user) !== uid);
  } else if (existing) {
    existing.type = type;
  } else {
    message.reactions.push({ user: req.user._id, type });
  }
  await message.save({ timestamps: false });
  res.json(await broadcastUpdated(conv, message));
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

/* ---------- Gọi video trong cuộc trò chuyện (Jitsi) ---------- */

// Tên hiển thị của cuộc gọi theo góc nhìn từng người: tên nhóm, hoặc tên người bên kia
const memberNames = async (conv) => {
  const users = await User.find({ _id: { $in: memberIds(conv) } }).select('name');
  return new Map(users.map((u) => [String(u._id), u.name]));
};

const convTitleFor = (conv, userId, names) => {
  if (conv.type === 'group') return conv.name;
  const other = memberIds(conv).find((id) => id !== String(userId));
  return names.get(other) || 'Cuộc gọi';
};

const callInfo = (conv, user, names) => ({
  conversationId: String(conv._id),
  domain: JITSI_DOMAIN(),
  roomName: conv.callRoom,
  title: convTitleFor(conv, user._id, names),
  user: { name: user.name, email: user.email },
});

// POST /api/chat/conversations/:id/call — bắt đầu cuộc gọi: đổ chuông cho các thành viên khác
exports.startCall = asyncHandler(async (req, res) => {
  const conv = await loadConversation(req.params.id, req.user, '+callRoom');
  const names = await memberNames(conv);

  const now = Date.now();
  const ongoing = conv.callStartedAt && now - conv.callStartedAt.getTime() < CALL_DEDUPE_MS;
  if (!conv.callRoom) conv.callRoom = `OC-call-${crypto.randomBytes(12).toString('hex')}`;
  if (!ongoing) conv.callStartedAt = new Date(now);
  await conv.save({ timestamps: false });

  if (!ongoing) {
    await postMessage(conv, req.user, { kind: 'call', text: `${req.user.name} đã bắt đầu cuộc gọi video` });
    const others = memberIds(conv).filter((id) => id !== String(req.user._id));
    others.forEach((id) => emitToUsers([id], 'chat:call', {
      conversationId: String(conv._id),
      title: convTitleFor(conv, id, names),
      isGroup: conv.type === 'group',
      from: { _id: String(req.user._id), name: req.user.name, avatar: req.user.avatar },
    }));
  }
  res.status(ongoing ? 200 : 201).json(callInfo(conv, req.user, names));
});

// GET /api/chat/conversations/:id/call — thông tin phòng để vào cuộc gọi
exports.getCall = asyncHandler(async (req, res) => {
  const conv = await loadConversation(req.params.id, req.user, '+callRoom');
  if (!conv.callRoom) throw httpError(404, 'Cuộc trò chuyện chưa có cuộc gọi nào');
  res.json(callInfo(conv, req.user, await memberNames(conv)));
});

exports.contactIds = contactIds;
exports.serializeMessage = serializeMessage;
exports.preview = preview;
