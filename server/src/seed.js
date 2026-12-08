/* Tạo dữ liệu demo: XÓA toàn bộ dữ liệu cũ rồi tạo tài khoản, danh mục, khóa học mẫu.
 * Chạy: npm run seed
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { UPLOAD_DIR } = require('./config/paths');
const User = require('./models/User');
const Category = require('./models/Category');
const Course = require('./models/Course');
const Enrollment = require('./models/Enrollment');
const Assignment = require('./models/Assignment');
const Submission = require('./models/Submission');
const Post = require('./models/Post');
const Conversation = require('./models/Conversation');
const Message = require('./models/Message');
const Notification = require('./models/Notification');
const Meeting = require('./models/Meeting');

// Tạo một file PDF 1 trang tối giản (chỉ ký tự ASCII) làm tài liệu mẫu
function makeSamplePdf(lines) {
  const text = lines
    .map((l, i) => `BT /F1 ${i === 0 ? 22 : 14} Tf 72 ${760 - i * 32} Td (${l.replace(/[()\\]/g, '\\$&')}) Tj ET`)
    .join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((obj, i) => {
    const offset = Buffer.byteLength(pdf);
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
    return offset;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return pdf;
}

const daysFromNow = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(23, 59, 0, 0);
  return d;
};

async function seed() {
  await connectDB();

  await Promise.all([
    User.deleteMany({}), Category.deleteMany({}), Course.deleteMany({}),
    Enrollment.deleteMany({}), Assignment.deleteMany({}), Submission.deleteMany({}),
    Post.deleteMany({}), Conversation.deleteMany({}), Message.deleteMany({}),
    Notification.deleteMany({}), Meeting.deleteMany({}),
  ]);
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  fs.readdirSync(UPLOAD_DIR)
    .filter((f) => f !== '.gitkeep')
    .forEach((f) => fs.rmSync(path.join(UPLOAD_DIR, f), { force: true }));

  // User.create chạy hook pre('save') để băm mật khẩu
  const [, teacher, student, ha] = await User.create([
    { name: 'Quản trị viên', email: 'admin@example.com', password: 'admin123', role: 'admin' },
    { name: 'Giảng viên Demo', email: 'teacher@example.com', password: 'teacher123', role: 'teacher' },
    { name: 'Sinh viên Demo', email: 'student@example.com', password: 'student123', role: 'student' },
    { name: 'Lê Thu Hà', email: 'ha@example.com', password: 'student123', role: 'student' },
    { name: 'Phạm Quốc Bảo', email: 'bao@example.com', password: 'student123', role: 'student', isActive: false },
  ]);

  const [lapTrinh, csdl, mang] = await Category.create([
    { name: 'Lập trình', description: 'Ngôn ngữ và kỹ thuật lập trình' },
    { name: 'Cơ sở dữ liệu', description: 'Thiết kế và quản trị CSDL' },
    { name: 'Mạng máy tính', description: 'Kiến trúc mạng, giao thức' },
    { name: 'Ngoại ngữ', description: 'Tiếng Anh chuyên ngành' },
  ]);

  const pdfName = 'seed-gioi-thieu-mern.pdf';
  fs.writeFileSync(
    path.join(UPLOAD_DIR, pdfName),
    makeSamplePdf([
      'Bai 1 - Gioi thieu MERN Stack',
      'MongoDB: CSDL NoSQL luu tru dang document',
      'Express.js: framework xay dung REST API tren Node.js',
      'React: thu vien xay dung giao dien theo component',
      'Node.js: moi truong chay JavaScript phia server',
    ])
  );

  const mern = await Course.create({
    title: 'Lập trình Web với MERN',
    description: 'Xây dựng ứng dụng web full-stack với MongoDB, Express, React và Node.js.',
    category: lapTrinh._id,
    teacher: teacher._id,
    materials: [
      { title: 'Slide Bài 1 - Giới thiệu MERN', type: 'pdf', file: pdfName, fileName: 'Slide-Bai-1-Gioi-thieu-MERN.pdf', fileSize: fs.statSync(path.join(UPLOAD_DIR, pdfName)).size },
      { title: 'Video: React Hooks cơ bản', type: 'video', url: 'https://www.youtube.com/results?search_query=react+hooks+co+ban' },
      {
        title: 'Bài đọc: RESTful API là gì?',
        type: 'text',
        content: 'REST là kiểu kiến trúc cho API web, dùng các phương thức HTTP (GET, POST, PUT, DELETE) trên các tài nguyên.',
      },
    ],
  });

  const csdlCourse = await Course.create({
    title: 'Cơ sở dữ liệu nâng cao',
    description: 'Thiết kế lược đồ, index, aggregation và tối ưu truy vấn.',
    category: csdl._id,
    teacher: teacher._id,
    materials: [
      { title: 'Bài đọc: Index trong MongoDB', type: 'text', content: 'Index giúp truy vấn nhanh hơn bằng cách lưu cấu trúc dữ liệu sắp xếp theo trường được đánh chỉ mục.' },
    ],
  });

  await Course.create({
    title: 'Mạng máy tính căn bản',
    description: 'Mô hình OSI, TCP/IP, định tuyến và chuyển mạch.',
    category: mang._id,
    teacher: teacher._id,
    materials: [
      { title: 'Bài đọc: Mô hình OSI 7 tầng', type: 'text', content: 'Physical, Data Link, Network, Transport, Session, Presentation, Application.' },
    ],
  });

  const [bt1] = await Assignment.create([
    { course: mern._id, title: 'Bài tập 1 - Xây dựng API CRUD', description: 'Xây dựng API quản lý sinh viên bằng Express + Mongoose.', dueDate: daysFromNow(12), maxScore: 10 },
    { course: mern._id, title: 'Bài tập 2 - Giao diện React', description: 'Dựng trang danh sách và form thêm mới bằng React Hooks.', dueDate: daysFromNow(19), maxScore: 10 },
  ]);

  await Enrollment.create([
    { student: student._id, course: mern._id, completedMaterials: [mern.materials[0]._id, mern.materials[1]._id] },
    { student: student._id, course: csdlCourse._id },
    { student: ha._id, course: mern._id },
  ]);

  await Submission.create([
    {
      assignment: bt1._id, student: student._id,
      text: 'Em đã hoàn thành API với đầy đủ 5 endpoint CRUD.',
      score: 9, feedback: 'Làm tốt, cần thêm validate dữ liệu.', gradedAt: new Date(),
    },
    { assignment: bt1._id, student: ha._id, text: 'Bài làm của em ạ, em chưa làm phần validate.' },
  ]);

  console.log('Đã tạo dữ liệu demo:');
  console.log('  admin@example.com   / admin123');
  console.log('  teacher@example.com / teacher123');
  console.log('  student@example.com / student123');
}

seed()
  .catch((err) => {
    console.error('Seed thất bại:', err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
