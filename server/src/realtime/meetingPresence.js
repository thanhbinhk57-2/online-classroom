/* Phòng họp realtime: ai đang ở trong buổi họp (qua trang web) và trạng thái mic / chia sẻ màn hình của họ.
 * - Mọi người trong buổi họp vào room `meeting:<id>` để nhận lệnh khóa mic / chặn chia sẻ.
 * - Giảng viên phụ trách vào thêm room `meeting-hosts:<id>` để nhận danh sách người tham gia.
 * Lưu trong bộ nhớ của server; khởi động lại server thì client tự vào lại khi kết nối lại.
 */
const Meeting = require('../models/Meeting');
const { getCourseOr404, assertCanView, canManage } = require('../utils/access');
const { assertJoinable } = require('../utils/meetingStatus');
const { httpError } = require('../utils/httpError');

const meetingRoom = (id) => `meeting:${id}`;
const hostRoom = (id) => `meeting-hosts:${id}`;

// meetingId -> Map(socketId -> { userId, name, avatar, host, audioMuted, sharing })
const people = new Map();

// Một người có thể mở nhiều tab: gộp theo userId
function participantsOf(meetingId) {
  const byUser = new Map();
  (people.get(meetingId) || new Map()).forEach((p) => {
    const cur = byUser.get(p.userId);
    if (!cur) byUser.set(p.userId, { ...p });
    else {
      cur.audioMuted = cur.audioMuted && p.audioMuted;
      cur.sharing = cur.sharing || p.sharing;
    }
  });
  return [...byUser.values()].sort((a, b) => Number(b.host) - Number(a.host) || a.name.localeCompare(b.name, 'vi'));
}

function register(io, socket) {
  const uid = String(socket.user._id);
  const joined = new Set();

  const sendParticipants = (meetingId) => {
    io.to(hostRoom(meetingId)).emit('meeting:participants', { meetingId, participants: participantsOf(meetingId) });
  };

  const leave = (meetingId) => {
    if (!joined.delete(meetingId)) return;
    socket.leave(meetingRoom(meetingId));
    socket.leave(hostRoom(meetingId));
    const map = people.get(meetingId);
    if (map) {
      map.delete(socket.id);
      if (!map.size) people.delete(meetingId);
    }
    sendParticipants(meetingId);
  };

  socket.on('meeting:enter', async (id, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    try {
      if (!/^[a-f\d]{24}$/i.test(String(id))) throw httpError(400, 'Buổi họp không hợp lệ');
      const meeting = await Meeting.findById(id);
      if (!meeting) throw httpError(404, 'Không tìm thấy buổi họp');
      const course = await getCourseOr404(meeting.course);
      await assertCanView(course, socket.user);
      const host = canManage(course, socket.user);
      assertJoinable(meeting, host);

      const meetingId = String(meeting._id);
      socket.join(meetingRoom(meetingId));
      if (host) socket.join(hostRoom(meetingId));
      joined.add(meetingId);
      if (!people.has(meetingId)) people.set(meetingId, new Map());
      people.get(meetingId).set(socket.id, {
        userId: uid, name: socket.user.name, avatar: socket.user.avatar || '', host, audioMuted: true, sharing: false,
      });
      sendParticipants(meetingId);
      reply({
        ok: true,
        host,
        controls: { micLocked: Boolean(meeting.controls?.micLocked), shareLocked: Boolean(meeting.controls?.shareLocked) },
        participants: host ? participantsOf(meetingId) : undefined,
      });
    } catch (err) {
      reply({ ok: false, message: err.message });
    }
  });

  // Client báo trạng thái mic / chia sẻ màn hình lấy từ sự kiện của Jitsi
  socket.on('meeting:state', ({ meetingId, audioMuted, sharing } = {}) => {
    const p = people.get(String(meetingId))?.get(socket.id);
    if (!p) return;
    if (typeof audioMuted === 'boolean') p.audioMuted = audioMuted;
    if (typeof sharing === 'boolean') p.sharing = sharing;
    sendParticipants(String(meetingId));
  });

  socket.on('meeting:leave', (id) => leave(String(id)));
  socket.on('disconnect', () => [...joined].forEach(leave));
}

module.exports = { register, meetingRoom };
