/* Tạo dữ liệu demo: XÓA toàn bộ dữ liệu cũ rồi tạo tài khoản, danh mục, khóa học mẫu.
 * Chạy: npm run seed
 * Chỉ chạy tự do với MongoDB local. MONGO_URI trỏ tới Atlas / máy chủ khác thì bị chặn,
 * trừ khi đặt ALLOW_REMOTE_SEED=yes (xem docs/ATLAS.md).
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { describeMongoUri } = require('./utils/mongoUri');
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
const Channel = require('./models/Channel');
const JoinRequest = require('./models/JoinRequest');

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

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

// Chốt chặn: database dùng chung (Atlas / máy chủ khác) thì không được xóa, trừ khi cho phép rõ ràng
async function guardRemoteSeed() {
  const uri = process.env.MONGO_URI;
  const info = describeMongoUri(uri);
  if (!uri || !info.valid || info.local) return; // thiếu / sai URI thì connectDB tự báo lỗi
  const target = `database "${info.dbName || 'test'}" trên ${info.host} (${info.label})`;
  if (process.env.ALLOW_REMOTE_SEED !== 'yes') {
    console.error(`ĐÃ CHẶN: npm run seed sẽ XÓA TOÀN BỘ ${target}.`);
    console.error('Database này dùng chung cho cả nhóm nên seed bị chặn, chưa xóa gì.');
    console.error('Chỉ khi cả nhóm đồng ý khởi tạo lại dữ liệu mẫu, chạy: ALLOW_REMOTE_SEED=yes npm run seed');
    console.error('(PowerShell: $env:ALLOW_REMOTE_SEED="yes"; npm run seed). Xem docs/ATLAS.md.');
    process.exit(1);
  }
  console.warn(`CẢNH BÁO: sắp XÓA TOÀN BỘ ${target} rồi tạo lại dữ liệu mẫu.`);
  console.warn('File trong server/uploads trên máy này cũng bị xóa. Nhấn Ctrl+C ngay để hủy.');
  for (let i = 5; i > 0; i -= 1) {
    console.warn(`  Bắt đầu sau ${i} giây...`);
    await sleep(1000);
  }
}

async function seed() {
  await guardRemoteSeed();
  await connectDB();

  await Promise.all([
    User.deleteMany({}), Category.deleteMany({}), Course.deleteMany({}),
    Enrollment.deleteMany({}), Assignment.deleteMany({}), Submission.deleteMany({}),
    Post.deleteMany({}), Conversation.deleteMany({}), Message.deleteMany({}),
    Notification.deleteMany({}), Meeting.deleteMany({}), Channel.deleteMany({}),
    JoinRequest.deleteMany({}),
  ]);
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  fs.readdirSync(UPLOAD_DIR)
    .filter((f) => f !== '.gitkeep')
    .forEach((f) => fs.rmSync(path.join(UPLOAD_DIR, f), { force: true }));

  // User.create chạy hook pre('save') để băm mật khẩu
  // Tài khoản @classroom.edu.vn là thành viên trường (do admin cấp); khang.do@gmail.com là khách tự đăng ký
  const [, teacher, student, ha, , guest] = await User.create([
    { name: 'Quản trị viên', email: 'admin@classroom.edu.vn', password: 'admin123', role: 'admin' },
    { name: 'Giảng viên Demo', email: 'teacher@classroom.edu.vn', password: 'teacher123', role: 'teacher' },
    { name: 'Sinh viên Demo', email: 'student@classroom.edu.vn', password: 'student123', role: 'student' },
    { name: 'Lê Thu Hà', email: 'ha@classroom.edu.vn', password: 'student123', role: 'student' },
    { name: 'Phạm Quốc Bảo', email: 'bao@classroom.edu.vn', password: 'student123', role: 'student', isActive: false },
    { name: 'Đỗ Minh Khang', email: 'khang.do@gmail.com', password: 'student123', role: 'student' },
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
  // Khách xin vào lớp MERN, giảng viên thấy ở tab Sinh viên > Yêu cầu tham gia
  await JoinRequest.create({ student: guest._id, course: mern._id });

  await Submission.create([
    {
      assignment: bt1._id, student: student._id,
      text: 'Em đã hoàn thành API với đầy đủ 5 endpoint CRUD.',
      score: 9, feedback: 'Làm tốt, cần thêm validate dữ liệu.', gradedAt: new Date(),
    },
    { assignment: bt1._id, student: ha._id, text: 'Bài làm của em ạ, em chưa làm phần validate.' },
  ]);

  // Kênh + bài đăng của lớp MERN
  const [chung, hoiDap, doAn] = await Channel.create([
    { course: mern._id, name: 'Chung', isGeneral: true, description: 'Kênh chung của cả lớp' },
    { course: mern._id, name: 'Hỏi đáp bài tập', description: 'Thắc mắc về bài tập, deadline', createdBy: teacher._id },
    { course: mern._id, name: 'Đồ án nhóm', description: 'Chia nhóm và trao đổi đồ án cuối kỳ', createdBy: teacher._id },
  ]);
  await Channel.create({ course: csdlCourse._id, name: 'Chung', isGeneral: true, description: 'Kênh chung của cả lớp' });
  await Post.create([
    {
      course: mern._id, channel: chung._id, author: teacher._id, isAnnouncement: true, pinned: true,
      content: 'Chào mừng các bạn đến với lớp Lập trình Web với MERN! Tài liệu tuần 1 đã có trong tab Tài liệu.',
      reactions: [{ user: student._id, type: 'like' }, { user: ha._id, type: 'love' }],
    },
    {
      course: mern._id, channel: hoiDap._id, author: student._id, mentions: [teacher._id],
      content: '@Giảng viên Demo cho em hỏi bài tập 1 có cần viết phần validate dữ liệu không ạ?',
      comments: [{ author: teacher._id, content: 'Có em nhé, dùng validate của Mongoose là đủ.' }],
    },
    {
      course: mern._id, channel: doAn._id, author: teacher._id,
      content: 'Các nhóm đăng ký đề tài đồ án trong kênh này trước thứ 6 tuần sau. Mỗi nhóm 2-3 bạn.',
    },
  ]);

  // Một cuộc trò chuyện mẫu giữa giảng viên và sinh viên
  const conv = await Conversation.create({
    type: 'direct',
    directKey: [String(teacher._id), String(student._id)].sort().join(':'),
    createdBy: student._id,
    members: [{ user: teacher._id }, { user: student._id }],
  });
  const base = Date.now() - 60 * 60 * 1000;
  const m1 = await Message.create({
    conversation: conv._id, sender: student._id, text: 'Thầy ơi, em nộp bài tập 1 rồi ạ.', createdAt: new Date(base),
  });
  const m2 = await Message.create({
    conversation: conv._id, sender: teacher._id, text: 'Thầy chấm rồi nhé, làm tốt lắm!', replyTo: m1._id,
    reactions: [{ user: student._id, type: 'love' }], createdAt: new Date(base + 5 * 60 * 1000),
  });
  conv.lastMessage = { text: m2.text, sender: teacher._id, at: m2.createdAt };
  conv.members.forEach((m) => { m.lastReadAt = m2.createdAt; });
  await conv.save();

  await User.updateOne({ _id: teacher._id }, { statusMessage: 'Giờ tiếp sinh viên: 14h-16h thứ 3' });

  const codes = await Course.find().select('title code');
  console.log('Đã tạo dữ liệu demo:');
  console.log('  admin@classroom.edu.vn   / admin123');
  console.log('  teacher@classroom.edu.vn / teacher123');
  console.log('  student@classroom.edu.vn / student123');
  console.log('  khang.do@gmail.com       / student123  (khách, đang chờ duyệt vào lớp MERN)');
  console.log('Mã lớp:');
  codes.forEach((c) => console.log(`  ${c.code}  ${c.title}`));
}

seed()
  .catch((err) => {
    console.error('Seed thất bại:', err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
