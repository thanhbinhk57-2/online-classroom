const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const asyncHandler = require('../utils/asyncHandler');
const { notify } = require('../services/notify');
const { httpError } = require('../utils/httpError');
const { sendStoredFile } = require('../utils/files');
const { serializeSubmission } = require('../utils/serialize');
const { getCourseOr404, canManage, assertManage } = require('../utils/access');

const loadSubmission = async (id) => {
  const submission = await Submission.findById(id);
  if (!submission) throw httpError(404, 'Không tìm thấy bài nộp');
  const assignment = await Assignment.findById(submission.assignment);
  if (!assignment) throw httpError(404, 'Bài tập không còn tồn tại');
  const course = await getCourseOr404(assignment.course);
  return { submission, assignment, course };
};

// PUT /api/submissions/:id/grade   body: { score, feedback }
exports.grade = asyncHandler(async (req, res) => {
  const { submission, assignment, course } = await loadSubmission(req.params.id);
  assertManage(course, req.user);

  const score = Number(req.body.score);
  if (req.body.score === '' || req.body.score === null || req.body.score === undefined || !Number.isFinite(score)) {
    throw httpError(400, 'Vui lòng nhập điểm hợp lệ');
  }
  if (score < 0 || score > assignment.maxScore) {
    throw httpError(400, `Điểm phải trong khoảng 0 – ${assignment.maxScore}`);
  }

  submission.score = score;
  if (req.body.feedback !== undefined) submission.feedback = String(req.body.feedback);
  submission.gradedAt = new Date();
  await submission.save();
  await submission.populate('student', 'name email');
  res.json(serializeSubmission(submission));

  await notify([submission.student._id], {
    type: 'graded',
    actor: req.user,
    title: `Bài "${assignment.title}" đã được chấm: ${score}/${assignment.maxScore}`,
    body: submission.feedback ? `Nhận xét: ${submission.feedback.slice(0, 200)}` : course.title,
    link: `/courses/${course._id}?tab=assignments`,
  });
});

// GET /api/submissions/mine — bảng điểm của sinh viên
exports.mySubmissions = asyncHandler(async (req, res) => {
  const submissions = await Submission.find({ student: req.user._id })
    .sort({ submittedAt: -1 })
    .populate({
      path: 'assignment',
      select: 'title maxScore dueDate course',
      populate: { path: 'course', select: 'title' },
    });
  res.json(submissions.filter((s) => s.assignment).map(serializeSubmission));
});

// GET /api/submissions/:id/file — SV chủ bài nộp hoặc giảng viên phụ trách/admin
exports.downloadFile = asyncHandler(async (req, res) => {
  const { submission, course } = await loadSubmission(req.params.id);
  const isAuthor = String(submission.student) === String(req.user._id);
  if (!isAuthor && !canManage(course, req.user)) throw httpError(403, 'Bạn không có quyền tải file này');
  if (!submission.file) throw httpError(404, 'Bài nộp không có file đính kèm');
  sendStoredFile(res, submission.file, submission.fileName);
});
