/* Nhắc hạn nộp: định kỳ tìm bài tập hết hạn trong 24 giờ tới và báo cho sinh viên chưa nộp.
 * dedupeKey bảo đảm mỗi sinh viên chỉ nhận 1 lần cho mỗi bài tập, kể cả khi server khởi động lại.
 */
const Assignment = require('../models/Assignment');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Submission = require('../models/Submission');
const { notify } = require('./notify');

const WINDOW_MS = 24 * 3600 * 1000;
const INTERVAL_MS = 15 * 60 * 1000;

async function runOnce() {
  const now = new Date();
  const due = await Assignment.find({ dueDate: { $gt: now, $lte: new Date(now.getTime() + WINDOW_MS) } });
  for (const a of due) {
    // eslint-disable-next-line no-await-in-loop
    const [students, submitted, course] = await Promise.all([
      Enrollment.find({ course: a.course }).distinct('student'),
      Submission.find({ assignment: a._id }).distinct('student'),
      Course.findById(a.course).select('title'),
    ]);
    const done = new Set(submitted.map(String));
    const pending = students.map(String).filter((id) => !done.has(id));
    if (!pending.length || !course) continue;
    const when = a.dueDate.toLocaleString('vi-VN', { timeZone: process.env.TZ || 'Asia/Ho_Chi_Minh', hour12: false });
    // eslint-disable-next-line no-await-in-loop
    await notify(pending, {
      type: 'deadline',
      title: `Sắp hết hạn nộp: ${a.title}`,
      body: `${course.title} · hạn ${when}`,
      link: `/courses/${a.course}?tab=assignments`,
      dedupeKey: `deadline:${a._id}:${a.dueDate.getTime()}`,
    });
  }
}

function startReminders() {
  const tick = () => runOnce().catch((err) => console.error('Nhắc hạn nộp lỗi:', err.message));
  setTimeout(tick, 10 * 1000);
  return setInterval(tick, INTERVAL_MS);
}

module.exports = { startReminders, runOnce };
