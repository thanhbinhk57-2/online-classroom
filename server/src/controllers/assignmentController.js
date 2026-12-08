const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Enrollment = require('../models/Enrollment');
const { notify } = require('../services/notify');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { removeFile } = require('../utils/files');
const { serializeSubmission } = require('../utils/serialize');
const {
  getCourseOr404, canManage, assertManage, findEnrollment, requireEnrollment,
} = require('../utils/access');

const getAssignmentWithCourse = async (id) => {
  const assignment = await Assignment.findById(id);
  if (!assignment) throw httpError(404, 'Không tìm thấy bài tập');
  const course = await getCourseOr404(assignment.course);
  return { assignment, course };
};

const parseDueDate = (value) => {
  const d = new Date(value);
  if (!value || Number.isNaN(d.getTime())) throw httpError(400, 'Hạn nộp không hợp lệ');
  return d;
};

const parseMaxScore = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) throw httpError(400, 'Điểm tối đa phải là số lớn hơn 0');
  return n;
};

// GET /api/courses/:courseId/assignments
exports.listAssignments = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.courseId);
  const manage = canManage(course, req.user);
  if (!manage && !(await findEnrollment(course, req.user))) {
    throw httpError(403, 'Bạn cần ghi danh khóa học để xem bài tập');
  }

  const assignments = await Assignment.find({ course: course._id }).sort({ dueDate: 1, createdAt: 1 }).lean();
  const ids = assignments.map((a) => a._id);

  if (manage) {
    const counts = await Submission.aggregate([
      { $match: { assignment: { $in: ids } } },
      { $group: { _id: '$assignment', total: { $sum: 1 }, graded: { $sum: { $cond: [{ $ne: ['$score', null] }, 1, 0] } } } },
    ]);
    const byId = new Map(counts.map((c) => [String(c._id), c]));
    return res.json(assignments.map((a) => ({
      ...a,
      submissionCount: byId.get(String(a._id))?.total || 0,
      gradedCount: byId.get(String(a._id))?.graded || 0,
    })));
  }

  const mine = await Submission.find({ student: req.user._id, assignment: { $in: ids } });
  const byAssignment = new Map(mine.map((s) => [String(s.assignment), s]));
  res.json(assignments.map((a) => ({ ...a, mySubmission: serializeSubmission(byAssignment.get(String(a._id))) })));
});

// POST /api/courses/:courseId/assignments
exports.createAssignment = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.courseId);
  assertManage(course, req.user);

  const { title, description } = req.body;
  const assignment = await Assignment.create({
    course: course._id,
    title,
    description,
    dueDate: parseDueDate(req.body.dueDate),
    maxScore: req.body.maxScore === undefined || req.body.maxScore === '' ? 10 : parseMaxScore(req.body.maxScore),
  });
  res.status(201).json(assignment);

  const students = await Enrollment.find({ course: course._id }).distinct('student');
  await notify(students, {
    type: 'assignment',
    actor: req.user,
    title: `Bài tập mới trong ${course.title}: ${assignment.title}`,
    body: `Hạn nộp ${assignment.dueDate.toLocaleString('vi-VN', { timeZone: process.env.TZ || 'Asia/Ho_Chi_Minh', hour12: false })}`,
    link: `/courses/${course._id}?tab=assignments`,
  });
});

// PUT /api/assignments/:id
exports.updateAssignment = asyncHandler(async (req, res) => {
  const { assignment, course } = await getAssignmentWithCourse(req.params.id);
  assertManage(course, req.user);

  const { title, description, dueDate, maxScore } = req.body;
  if (title !== undefined) assignment.title = title;
  if (description !== undefined) assignment.description = description;
  if (dueDate !== undefined) assignment.dueDate = parseDueDate(dueDate);
  if (maxScore !== undefined) {
    const n = parseMaxScore(maxScore);
    if (await Submission.exists({ assignment: assignment._id, score: { $gt: n } })) {
      throw httpError(400, 'Đã có bài được chấm cao hơn điểm tối đa mới');
    }
    assignment.maxScore = n;
  }
  await assignment.save();
  res.json(assignment);
});

// DELETE /api/assignments/:id — xóa bài tập và các bài nộp
exports.deleteAssignment = asyncHandler(async (req, res) => {
  const { assignment, course } = await getAssignmentWithCourse(req.params.id);
  assertManage(course, req.user);

  const submissions = await Submission.find({ assignment: assignment._id }).select('file');
  submissions.forEach((s) => removeFile(s.file));
  await Submission.deleteMany({ assignment: assignment._id });
  await assignment.deleteOne();
  res.json({ message: 'Đã xóa bài tập' });
});

// POST /api/assignments/:id/submissions  (multipart: text?, file?) — nộp lại được khi chưa chấm
exports.submit = asyncHandler(async (req, res) => {
  const { assignment, course } = await getAssignmentWithCourse(req.params.id);
  await requireEnrollment(course, req.user);

  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  let submission = await Submission.findOne({ assignment: assignment._id, student: req.user._id });

  if (submission && submission.score !== null) {
    throw httpError(400, 'Bài đã được chấm, không thể nộp lại');
  }
  const willHaveFile = Boolean(req.file || submission?.file);
  if (!text && !willHaveFile) throw httpError(400, 'Vui lòng nhập nội dung hoặc đính kèm file');

  const isNew = !submission;
  if (isNew) submission = new Submission({ assignment: assignment._id, student: req.user._id });

  submission.text = text;
  if (req.file) {
    removeFile(submission.file); // thay file cũ
    submission.file = req.file.filename;
    submission.fileName = req.file.originalname;
  }
  submission.submittedAt = new Date();
  await submission.save();

  res.status(isNew ? 201 : 200).json(serializeSubmission(submission));
});

// GET /api/assignments/:id/submissions
exports.listSubmissions = asyncHandler(async (req, res) => {
  const { assignment, course } = await getAssignmentWithCourse(req.params.id);
  assertManage(course, req.user);

  const submissions = await Submission.find({ assignment: assignment._id })
    .sort({ submittedAt: 1 })
    .populate('student', 'name email');

  res.json({
    assignment: { ...assignment.toObject(), course: { _id: course._id, title: course.title } },
    submissions: submissions.map(serializeSubmission),
  });
});
