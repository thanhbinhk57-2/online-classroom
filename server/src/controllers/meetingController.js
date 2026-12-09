const crypto = require('crypto');
const Meeting = require('../models/Meeting');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const {
  getCourseOr404, canManage, assertManage, assertCanView, courseMemberIds,
} = require('../utils/access');
const { emitToCourse, emitToMeeting } = require('../realtime/io');
const { notify } = require('../services/notify');
const { meetingStatus: status, assertJoinable } = require('../utils/meetingStatus');

const JITSI_DOMAIN = () => process.env.JITSI_DOMAIN || 'meet.jit.si';

const serialize = (m) => {
  const obj = m.toObject ? m.toObject() : { ...m };
  delete obj.roomName;
  delete obj.__v;
  return { ...obj, status: status(obj) };
};

const parseStart = (value) => {
  const d = new Date(value);
  if (!value || Number.isNaN(d.getTime())) throw httpError(400, 'Thời gian bắt đầu không hợp lệ');
  return d;
};

const loadMeeting = async (id) => {
  const meeting = await Meeting.findById(id).select('+roomName');
  if (!meeting) throw httpError(404, 'Không tìm thấy buổi họp');
  const course = await getCourseOr404(meeting.course);
  return { meeting, course };
};

// GET /api/courses/:courseId/meetings
exports.listMeetings = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.courseId);
  await assertCanView(course, req.user);
  const meetings = await Meeting.find({ course: course._id }).sort({ startAt: -1 }).populate('createdBy', 'name');
  res.json(meetings.map(serialize));
});

// POST /api/courses/:courseId/meetings  { title, description, startAt, durationMin }
exports.createMeeting = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.courseId);
  assertManage(course, req.user);

  const { title, description } = req.body;
  const meeting = await Meeting.create({
    course: course._id,
    title,
    description,
    startAt: parseStart(req.body.startAt),
    durationMin: req.body.durationMin === undefined || req.body.durationMin === '' ? 60 : Number(req.body.durationMin),
    createdBy: req.user._id,
    roomName: `OnlineClassroom-${crypto.randomBytes(12).toString('hex')}`,
  });
  await meeting.populate('createdBy', 'name');
  const data = serialize(meeting);
  emitToCourse(course._id, 'meeting:created', data);
  res.status(201).json(data);

  const when = new Date(meeting.startAt).toLocaleString('vi-VN', { timeZone: process.env.TZ || 'Asia/Ho_Chi_Minh', hour12: false });
  await notify(await courseMemberIds(course), {
    type: 'meeting', actor: req.user, link: `/courses/${course._id}?tab=meetings`,
    title: `Buổi họp mới trong ${course.title}: ${meeting.title}`, body: `Bắt đầu lúc ${when}`,
  });
});

// DELETE /api/meetings/:id
exports.deleteMeeting = asyncHandler(async (req, res) => {
  const { meeting, course } = await loadMeeting(req.params.id);
  assertManage(course, req.user);
  await meeting.deleteOne();
  emitToCourse(course._id, 'meeting:deleted', { _id: String(meeting._id) });
  res.json({ message: 'Đã xóa buổi họp' });
});

// GET /api/meetings/:id/join — trả thông tin phòng Jitsi cho thành viên lớp
exports.joinMeeting = asyncHandler(async (req, res) => {
  const { meeting, course } = await loadMeeting(req.params.id);
  await assertCanView(course, req.user);
  const manage = canManage(course, req.user);
  assertJoinable(meeting, manage);

  res.json({
    meeting: { ...serialize(meeting), course: { _id: course._id, title: course.title } },
    domain: JITSI_DOMAIN(),
    roomName: meeting.roomName,
    isModerator: manage,
    user: { name: req.user.name, email: req.user.email },
  });
});

const controlsOf = (m) => ({ micLocked: Boolean(m.controls?.micLocked), shareLocked: Boolean(m.controls?.shareLocked) });

// PATCH /api/meetings/:id/controls  { micLocked?, shareLocked? } — giảng viên khóa mic / chặn chia sẻ màn hình
exports.updateControls = asyncHandler(async (req, res) => {
  const { meeting, course } = await loadMeeting(req.params.id);
  assertManage(course, req.user);
  const keys = ['micLocked', 'shareLocked'].filter((k) => req.body[k] !== undefined);
  if (!keys.length) throw httpError(400, 'Không có thay đổi nào');
  keys.forEach((k) => {
    if (typeof req.body[k] !== 'boolean') throw httpError(400, `${k} phải là true hoặc false`);
    meeting.set(`controls.${k}`, req.body[k]);
  });
  await meeting.save();
  const controls = controlsOf(meeting);
  emitToMeeting(meeting._id, 'meeting:controls', { meetingId: String(meeting._id), controls });
  res.json({ controls });
});

const MODERATE_ACTIONS = ['mute', 'stopShare'];

// POST /api/meetings/:id/moderate  { action: 'mute' | 'stopShare', userId? } — không có userId thì áp dụng cho mọi sinh viên
exports.moderate = asyncHandler(async (req, res) => {
  const { meeting, course } = await loadMeeting(req.params.id);
  assertManage(course, req.user);
  const { action, userId } = req.body;
  if (!MODERATE_ACTIONS.includes(action)) throw httpError(400, 'Thao tác không hợp lệ');
  if (userId !== undefined && userId !== null && !/^[a-f\d]{24}$/i.test(String(userId))) {
    throw httpError(400, 'Người dùng không hợp lệ');
  }
  emitToMeeting(meeting._id, 'meeting:moderate', {
    meetingId: String(meeting._id), action, userId: userId ? String(userId) : null, by: req.user.name,
  });
  res.json({ ok: true });
});

// GET /api/calendar?from=<ISO>&to=<ISO> — hạn nộp bài + buổi họp của các lớp mình tham gia
exports.calendar = asyncHandler(async (req, res) => {
  const from = new Date(req.query.from);
  const to = new Date(req.query.to);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) {
    throw httpError(400, 'Khoảng thời gian không hợp lệ');
  }
  if (to - from > 100 * 24 * 3600 * 1000) throw httpError(400, 'Khoảng thời gian tối đa 100 ngày');

  let courseIds;
  if (req.user.role === 'admin') courseIds = await Course.find().distinct('_id');
  else if (req.user.role === 'teacher') courseIds = await Course.find({ teacher: req.user._id }).distinct('_id');
  else courseIds = await Enrollment.find({ student: req.user._id }).distinct('course');

  const [courses, assignments, meetings] = await Promise.all([
    Course.find({ _id: { $in: courseIds } }).select('title'),
    Assignment.find({ course: { $in: courseIds }, dueDate: { $gte: from, $lt: to } }).select('title dueDate course maxScore'),
    Meeting.find({ course: { $in: courseIds }, startAt: { $gte: from, $lt: to } }),
  ]);
  const titles = new Map(courses.map((c) => [String(c._id), c.title]));

  let submitted = new Set();
  if (req.user.role === 'student') {
    const ids = await Submission.find({ student: req.user._id, assignment: { $in: assignments.map((a) => a._id) } }).distinct('assignment');
    submitted = new Set(ids.map(String));
  }

  const events = [
    ...assignments.map((a) => ({
      _id: String(a._id),
      kind: 'assignment',
      title: a.title,
      start: a.dueDate,
      courseId: String(a.course),
      courseTitle: titles.get(String(a.course)),
      submitted: req.user.role === 'student' ? submitted.has(String(a._id)) : undefined,
    })),
    ...meetings.map((m) => ({
      _id: String(m._id),
      kind: 'meeting',
      title: m.title,
      start: m.startAt,
      durationMin: m.durationMin,
      status: status(m),
      courseId: String(m.course),
      courseTitle: titles.get(String(m.course)),
    })),
  ].sort((a, b) => new Date(a.start) - new Date(b.start));

  res.json(events);
});
