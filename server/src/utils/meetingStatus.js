const { httpError } = require('./httpError');

// Cho phép vào phòng sớm 15 phút trước giờ bắt đầu
const EARLY_JOIN_MS = 15 * 60 * 1000;

const meetingStatus = (m, now = Date.now()) => {
  const start = new Date(m.startAt).getTime();
  const end = start + m.durationMin * 60 * 1000;
  if (now > end) return 'ended';
  if (now >= start - EARLY_JOIN_MS) return 'live';
  return 'upcoming';
};

// Giảng viên vào được bất cứ lúc nào; sinh viên chỉ khi buổi họp đang diễn ra
const assertJoinable = (meeting, isHost) => {
  if (isHost) return;
  const s = meetingStatus(meeting);
  if (s === 'upcoming') throw httpError(400, 'Buổi họp chưa bắt đầu (mở trước 15 phút)');
  if (s === 'ended') throw httpError(400, 'Buổi họp đã kết thúc');
};

module.exports = { EARLY_JOIN_MS, meetingStatus, assertJoinable };
