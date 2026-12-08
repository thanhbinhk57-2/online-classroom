const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');

/**
 * Tiến độ = (số tài liệu đã học + số bài tập đã nộp) / (tổng tài liệu + tổng bài tập), làm tròn %.
 * assignmentIds có thể truyền sẵn để tránh truy vấn lặp khi tính cho nhiều sinh viên.
 */
async function computeProgress(course, studentId, completedMaterials = [], assignmentIds = null) {
  const ids = assignmentIds || (await Assignment.find({ course: course._id }).distinct('_id'));
  const submitted = ids.length
    ? await Submission.countDocuments({ student: studentId, assignment: { $in: ids } })
    : 0;

  const materialIds = new Set(course.materials.map((m) => String(m._id)));
  const done = completedMaterials.filter((id) => materialIds.has(String(id))).length;

  const total = course.materials.length + ids.length;
  return total ? Math.round(((done + submitted) * 100) / total) : 0;
}

module.exports = { computeProgress };
