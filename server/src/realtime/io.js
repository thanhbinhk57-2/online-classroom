/* Lớp realtime dùng Socket.IO
 * - Xác thực bằng chính JWT của REST API (handshake.auth.token)
 * - Mỗi người dùng vào room `user:<id>` để nhận thông báo, tin nhắn riêng
 * - Khi xem một khóa học, client xin vào room `course:<id>` (có kiểm tra quyền) để nhận bảng tin realtime
 * - Theo dõi trạng thái online (một người có thể mở nhiều tab)
 */
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const { getCourseOr404, assertCanView } = require('../utils/access');
const meetingPresence = require('./meetingPresence');

let io = null;
const onlineCount = new Map(); // userId -> số kết nối đang mở
const statusOf = new Map(); // userId -> trạng thái tự chọn của người đang online

const userRoom = (id) => `user:${id}`;
const courseRoom = (id) => `course:${id}`;

const isOnline = (id) => onlineCount.has(String(id));
const onlineIds = () => [...onlineCount.keys()];

function emitToUsers(userIds, event, payload) {
  if (!io) return;
  const rooms = [...new Set(userIds.map(String))].map(userRoom);
  if (rooms.length) io.to(rooms).emit(event, payload);
}

// Người rời lớp / bị xóa khỏi lớp thì không còn nhận sự kiện realtime của lớp đó
function leaveCourseRoom(userId, courseId) {
  if (io) io.in(userRoom(userId)).socketsLeave(courseRoom(courseId));
}

function emitToCourse(courseId, event, payload) {
  if (io) io.to(courseRoom(courseId)).emit(event, payload);
}

// Gửi tới mọi người đang ở trong một buổi họp (qua trang web)
function emitToMeeting(meetingId, event, payload) {
  if (io) io.to(meetingPresence.meetingRoom(String(meetingId))).emit(event, payload);
}

function init(httpServer, corsOrigin) {
  io = new Server(httpServer, { cors: { origin: corsOrigin } });

  io.use(async (socket, next) => {
    try {
      const { token } = socket.handshake.auth || {};
      if (!token) return next(new Error('UNAUTHORIZED'));
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(payload.id);
      if (!user || !user.isActive) return next(new Error('UNAUTHORIZED'));
      socket.user = user;
      return next();
    } catch {
      return next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const uid = String(socket.user._id);
    socket.join(userRoom(uid));

    const prev = onlineCount.get(uid) || 0;
    onlineCount.set(uid, prev + 1);
    statusOf.set(uid, socket.user.status || 'available');
    if (prev === 0) socket.broadcast.emit('presence:update', { userId: uid, online: true, status: statusOf.get(uid) });
    socket.emit('presence:list', onlineIds());
    socket.emit('presence:statuses', Object.fromEntries(statusOf));

    // Vào / rời kênh của một khóa học
    socket.on('course:join', async (courseId, ack) => {
      try {
        const course = await getCourseOr404(courseId);
        await assertCanView(course, socket.user);
        socket.join(courseRoom(course._id));
        if (typeof ack === 'function') ack({ ok: true });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, message: err.message });
      }
    });
    socket.on('course:leave', (courseId) => socket.leave(courseRoom(courseId)));

    // Phòng họp: danh sách người tham gia, lệnh khóa mic / chặn chia sẻ màn hình
    meetingPresence.register(io, socket);

    // "Đang gõ..." trong cuộc trò chuyện: chỉ chuyển tiếp cho thành viên khác
    socket.on('chat:typing', async ({ conversationId, typing } = {}) => {
      try {
        const conv = await Conversation.findOne({ _id: conversationId, 'members.user': uid }).select('members.user');
        if (!conv) return;
        const others = conv.members.map((m) => String(m.user)).filter((id) => id !== uid);
        emitToUsers(others, 'chat:typing', {
          conversationId: String(conv._id), userId: uid, name: socket.user.name, typing: Boolean(typing),
        });
      } catch {
        /* bỏ qua id không hợp lệ */
      }
    });

    socket.on('disconnect', () => {
      const n = (onlineCount.get(uid) || 1) - 1;
      if (n <= 0) {
        onlineCount.delete(uid);
        statusOf.delete(uid);
        io.emit('presence:update', { userId: uid, online: false });
      } else {
        onlineCount.set(uid, n);
      }
    });
  });

  return io;
}

// Người dùng đổi trạng thái (Có mặt / Bận / ...): báo cho mọi người nếu đang online
function setPresenceStatus(userId, status) {
  const uid = String(userId);
  if (!onlineCount.has(uid)) return;
  statusOf.set(uid, status);
  if (io) io.emit('presence:update', { userId: uid, online: true, status });
}

// Đổi tên / ảnh đại diện: các tab khác của chính họ và người đang xem cập nhật ngay
function broadcastProfile(user) {
  if (io) {
    io.emit('user:updated', {
      _id: String(user._id), name: user.name, avatar: user.avatar, statusMessage: user.statusMessage,
    });
  }
}

module.exports = {
  init, emitToUsers, emitToCourse, emitToMeeting, leaveCourseRoom, isOnline, onlineIds, setPresenceStatus, broadcastProfile,
};
