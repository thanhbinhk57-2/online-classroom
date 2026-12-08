/* Xuất bảng điểm của một lớp ra file Excel:
 * mỗi sinh viên một dòng, mỗi bài tập một cột điểm, cuối cùng là điểm trung bình (thang 10) và tiến độ.
 */
const ExcelJS = require('exceljs');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Enrollment = require('../models/Enrollment');
const { computeProgress } = require('../utils/progress');

const fileSafe = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');

async function buildGradebook(course) {
  const [assignments, enrollments] = await Promise.all([
    Assignment.find({ course: course._id }).sort({ dueDate: 1 }),
    Enrollment.find({ course: course._id }).populate('student', 'name email'),
  ]);
  const assignmentIds = assignments.map((a) => a._id);
  const submissions = await Submission.find({ assignment: { $in: assignmentIds } });
  const byKey = new Map(submissions.map((s) => [`${s.student}:${s.assignment}`, s]));

  const students = enrollments
    .filter((e) => e.student)
    .sort((a, b) => a.student.name.localeCompare(b.student.name, 'vi'));

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Online Classroom';
  wb.created = new Date();
  const ws = wb.addWorksheet('Bảng điểm', { views: [{ state: 'frozen', xSplit: 3, ySplit: 3 }] });

  const lastCol = 3 + assignments.length + 2;
  ws.mergeCells(1, 1, 1, lastCol);
  ws.getCell(1, 1).value = `Bảng điểm: ${course.title}`;
  ws.getCell(1, 1).font = { bold: true, size: 14 };
  ws.mergeCells(2, 1, 2, lastCol);
  ws.getCell(2, 1).value = `Xuất lúc ${new Date().toLocaleString('vi-VN', { timeZone: process.env.TZ || 'Asia/Ho_Chi_Minh', hour12: false })}`
    + ' · ô trống = chưa nộp, "Chờ chấm" = đã nộp nhưng chưa có điểm';
  ws.getCell(2, 1).font = { italic: true, color: { argb: 'FF64748B' } };

  const header = ['STT', 'Họ tên', 'Email', ...assignments.map((a) => `${a.title} (/${a.maxScore})`), 'TB (thang 10)', 'Tiến độ (%)'];
  const headerRow = ws.getRow(3);
  headerRow.values = header;
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  headerRow.height = 32;
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
  });

  const rows = await Promise.all(students.map(async (e, i) => {
    let sum = 0;
    let graded = 0;
    const scores = assignments.map((a) => {
      const s = byKey.get(`${e.student._id}:${a._id}`);
      if (!s) return null;
      if (s.score === null || s.score === undefined) return 'Chờ chấm';
      sum += (s.score / a.maxScore) * 10;
      graded += 1;
      return s.score;
    });
    const progress = await computeProgress(course, e.student._id, e.completedMaterials, assignmentIds);
    return [i + 1, e.student.name, e.student.email, ...scores, graded ? Math.round((sum / graded) * 100) / 100 : null, progress];
  }));
  rows.forEach((r) => ws.addRow(r));

  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 26;
  ws.getColumn(3).width = 28;
  for (let c = 4; c <= lastCol; c += 1) {
    ws.getColumn(c).width = 16;
    ws.getColumn(c).alignment = { horizontal: 'center' };
  }
  const border = { style: 'thin', color: { argb: 'FFCBD5E1' } };
  ws.eachRow((row, n) => {
    if (n < 3) return;
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.border = {
        top: border, left: border, bottom: border, right: border,
      };
    });
  });

  return { buffer: await wb.xlsx.writeBuffer(), fileName: `Bang-diem-${fileSafe(course.title) || 'lop-hoc'}.xlsx` };
}

module.exports = { buildGradebook };
