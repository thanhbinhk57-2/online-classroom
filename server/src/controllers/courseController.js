const Course = require('../models/Course');
const Category = require('../models/Category');
const Enrollment = require('../models/Enrollment');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Post = require('../models/Post');
const Meeting = require('../models/Meeting');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const { removeFile } = require('../utils/files');
const { computeProgress } = require('../utils/progress');
const { serializeMaterial } = require('../utils/serialize');
const {
  getCourseOr404, canManage, assertManage, findEnrollment, assertCanView,
} = require('../utils/access');
const User = require('../models/User');
const Channel = require('../models/Channel');
const { isOnline } = require('../realtime/io');
const { notify } = require('../services/notify');
const { escapeRegex } = require('../utils/text');

const normalizeCategory = async (category) => {
  if (category === undefined) return undefined;
  if (!category) return null;
  if (!(await Category.exists({ _id: category }))) throw httpError(400, 'Danh mục không tồn tại');
  return category;
};

// Thông tin khóa học không kèm nội dung tài liệu (dùng cho danh sách). Mã lớp chỉ trả cho người quản lý.
const summary = (course, withCode = false) => {
  const { materials = [], code, ...rest } = course.toObject ? course.toObject() : course;
  return { ...rest, materialCount: materials.length, ...(withCode ? { code } : {}) };
};

// Lớp tạo trước khi có tính năng mã lớp: sinh mã khi giảng viên mở lớp lần đầu
const ensureCode = async (course) => {
  if (course.code) return course.code;
  const code = Course.generateCode();
  await Course.updateOne({ _id: course._id, code: { $exists: false } }, { $set: { code } }, { timestamps: false });
  const fresh = await Course.findById(course._id).select('code');
  return fresh.code;
};

const populateCourse = (query) => query.populate('category', 'name').populate('teacher', 'name email');

// GET /api/courses?search=&category=  — danh sách lớp đang mở
exports.listCourses = asyncHandler(async (req, res) => {
  const { search, category } = req.query;
  const filter = { isOpen: true };
  if (search && search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ title: rx }, { description: rx }];
  }
  if (category) filter.category = category;

  const courses = await populateCourse(Course.find(filter)).sort({ createdAt: -1 });

  let enrolledIds = new Set();
  if (req.user.role === 'student') {
    const ids = await Enrollment.find({ student: req.user._id }).distinct('course');
    enrolledIds = new Set(ids.map(String));
  }

  res.json(courses.map((c) => ({ ...summary(c, canManage(c, req.user)), enrolled: enrolledIds.has(String(c._id)) })));
});

// GET /api/courses/mine — teacher: khóa mình dạy; student: khóa đã ghi danh kèm % tiến độ
exports.myCourses = asyncHandler(async (req, res) => {
  if (req.user.role === 'teacher') {
    const courses = await populateCourse(Course.find({ teacher: req.user._id })).sort({ createdAt: -1 });
    return res.json(courses.map((c) => summary(c, true)));
  }

  const enrollments = await Enrollment.find({ student: req.user._id })
    .sort({ createdAt: -1 })
    .populate({ path: 'course', populate: [{ path: 'category', select: 'name' }, { path: 'teacher', select: 'name email' }] });

  const result = await Promise.all(
    enrollments
      .filter((e) => e.course)
      .map(async (e) => ({
        ...summary(e.course),
        enrolled: true,
        enrolledAt: e.createdAt,
        progress: await computeProgress(e.course, req.user._id, e.completedMaterials),
      }))
  );
  res.json(result);
});

// GET /api/courses/:id
exports.getCourse = asyncHandler(async (req, res) => {
  const course = await populateCourse(Course.findById(req.params.id));
  if (!course) throw httpError(404, 'Không tìm thấy khóa học');

  const manage = canManage(course, req.user);
  const enrollment = await findEnrollment(course, req.user);
  if (!manage && !enrollment && !course.isOpen) throw httpError(403, 'Khóa học đã đóng ghi danh');

  const canView = manage || Boolean(enrollment);
  const data = course.toObject();
  if (manage) data.code = await ensureCode(course);
  else delete data.code;
  data.materialCount = course.materials.length;
  data.materials = canView ? course.materials.map((m) => serializeMaterial(course._id, m)) : [];

  const assignmentCount = await Assignment.countDocuments({ course: course._id });
  const studentCount = manage ? await Enrollment.countDocuments({ course: course._id }) : undefined;

  res.json({
    course: data,
    canManage: manage,
    enrolled: Boolean(enrollment),
    completedMaterials: enrollment ? enrollment.completedMaterials : [],
    progress: enrollment ? await computeProgress(course, req.user._id, enrollment.completedMaterials) : null,
    assignmentCount,
    studentCount,
  });
});

// POST /api/courses
exports.createCourse = asyncHandler(async (req, res) => {
  const { title, description, isOpen } = req.body;
  const category = await normalizeCategory(req.body.category);
  const course = await Course.create({
    title,
    description,
    category: category ?? null,
    isOpen: isOpen === undefined ? true : Boolean(isOpen),
    teacher: req.user._id,
  });
  res.status(201).json(summary(await populateCourse(Course.findById(course._id)), true));
});

// PUT /api/courses/:id
exports.updateCourse = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  assertManage(course, req.user);

  const { title, description, isOpen } = req.body;
  if (title !== undefined) course.title = title;
  if (description !== undefined) course.description = description;
  if (isOpen !== undefined) course.isOpen = Boolean(isOpen);
  const category = await normalizeCategory(req.body.category);
  if (category !== undefined) course.category = category;

  await course.save();
  res.json(summary(await populateCourse(Course.findById(course._id)), true));
});

// DELETE /api/courses/:id — xóa khóa học cùng tài liệu, ghi danh, bài tập, bài nộp
exports.deleteCourse = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  assertManage(course, req.user);

  const assignmentIds = await Assignment.find({ course: course._id }).distinct('_id');
  const submissions = await Submission.find({ assignment: { $in: assignmentIds } }).select('file');

  const posts = await Post.find({ course: course._id }).select('file');

  submissions.forEach((s) => removeFile(s.file));
  course.materials.forEach((m) => removeFile(m.file));
  posts.forEach((p) => removeFile(p.file));

  await Promise.all([
    Submission.deleteMany({ assignment: { $in: assignmentIds } }),
    Assignment.deleteMany({ course: course._id }),
    Enrollment.deleteMany({ course: course._id }),
    Post.deleteMany({ course: course._id }),
    Meeting.deleteMany({ course: course._id }),
    Channel.deleteMany({ course: course._id }),
  ]);
  await course.deleteOne();
  res.json({ message: 'Đã xóa khóa học' });
});

// GET /api/courses/:id/students
exports.listStudents = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  assertManage(course, req.user);

  const assignmentIds = await Assignment.find({ course: course._id }).distinct('_id');
  const enrollments = await Enrollment.find({ course: course._id })
    .sort({ createdAt: 1 })
    .populate('student', 'name email isActive avatar');

  const result = await Promise.all(
    enrollments
      .filter((e) => e.student)
      .map(async (e) => ({
        _id: e._id,
        student: e.student,
        enrolledAt: e.createdAt,
        progress: await computeProgress(course, e.student._id, e.completedMaterials, assignmentIds),
      }))
  );
  res.json(result);
});

// GET /api/courses/:id/members — giảng viên + sinh viên (cho @nhắc tên, mọi thành viên lớp đều xem được)
exports.listMembers = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  await assertCanView(course, req.user);
  const [teacher, enrollments] = await Promise.all([
    User.findById(course.teacher).select('name role avatar'),
    Enrollment.find({ course: course._id }).populate('student', 'name role isActive avatar'),
  ]);
  const students = enrollments.map((e) => e.student).filter((s) => s && s.isActive);
  res.json([teacher, ...students].filter(Boolean).map((u) => ({
    _id: u._id, name: u.name, role: u.role, avatar: u.avatar, online: isOnline(u._id),
  })));
});

// POST /api/courses/join { code } — sinh viên tham gia lớp bằng mã (kể cả lớp không hiện công khai)
exports.joinByCode = asyncHandler(async (req, res) => {
  const code = typeof req.body.code === 'string' ? req.body.code.trim().toUpperCase().replace(/\s+/g, '') : '';
  if (!code) throw httpError(400, 'Vui lòng nhập mã lớp');
  const course = await Course.findOne({ code });
  if (!course) throw httpError(404, 'Mã lớp không đúng hoặc đã được đổi');

  if (await Enrollment.exists({ course: course._id, student: req.user._id })) {
    return res.json({ courseId: course._id, title: course.title, alreadyEnrolled: true });
  }
  try {
    await Enrollment.create({ course: course._id, student: req.user._id });
  } catch (err) {
    if (err.code !== 11000) throw err; // bấm 2 lần liên tiếp
  }
  res.status(201).json({ courseId: course._id, title: course.title, alreadyEnrolled: false });

  await notify([course.teacher], {
    type: 'join', actor: req.user, link: `/courses/${course._id}?tab=students`,
    title: `${req.user.name} đã tham gia ${course.title} bằng mã lớp`,
  });
});

// POST /api/courses/:id/code — tạo mã lớp mới (mã cũ hết hiệu lực)
exports.resetCode = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  assertManage(course, req.user);
  course.code = Course.generateCode();
  await course.save();
  res.json({ code: course.code });
});

// GET /api/courses/:id/files — tab Tệp: gom file tài liệu và file đính kèm bài đăng của mọi kênh
exports.listFiles = asyncHandler(async (req, res) => {
  const course = await populateCourse(Course.findById(req.params.id));
  if (!course) throw httpError(404, 'Không tìm thấy khóa học');
  await assertCanView(course, req.user);

  const [posts, channels] = await Promise.all([
    Post.find({ course: course._id, file: { $exists: true, $ne: null } })
      .select('fileName fileSize author channel createdAt')
      .populate('author', 'name'),
    Channel.find({ course: course._id }).select('name'),
  ]);
  const channelName = new Map(channels.map((c) => [String(c._id), c.name]));

  const files = [
    ...course.materials
      .filter((m) => m.type === 'pdf' && m.file)
      .map((m) => ({
        _id: String(m._id),
        source: 'material',
        name: m.fileName || m.title,
        title: m.title,
        size: m.fileSize || null,
        url: `/api/courses/${course._id}/materials/${m._id}/download`,
        uploadedBy: course.teacher ? { _id: course.teacher._id, name: course.teacher.name } : null,
        location: 'Tài liệu',
        createdAt: m.createdAt,
      })),
    ...posts.map((p) => ({
      _id: String(p._id),
      source: 'post',
      name: p.fileName,
      size: p.fileSize || null,
      url: `/api/posts/${p._id}/file`,
      uploadedBy: p.author ? { _id: p.author._id, name: p.author.name } : null,
      location: channelName.get(String(p.channel)) || 'Chung',
      channelId: p.channel ? String(p.channel) : null,
      createdAt: p.createdAt,
    })),
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json(files);
});

// GET /api/courses/:id/grades/export — bảng điểm Excel (.xlsx) của cả lớp
exports.exportGrades = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  assertManage(course, req.user);
  const { buildGradebook } = require('../services/gradebook'); // exceljs chỉ nạp khi cần
  const { buffer, fileName } = await buildGradebook(course);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="bang-diem.xlsx"; filename*=UTF-8''${encodeURIComponent(fileName)}`);
  res.send(Buffer.from(buffer));
});

// POST /api/courses/:id/enroll
exports.enroll = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  if (!course.isOpen) throw httpError(400, 'Khóa học đã đóng ghi danh');
  if (await Enrollment.exists({ course: course._id, student: req.user._id })) {
    throw httpError(409, 'Bạn đã ghi danh khóa học này');
  }
  const enrollment = await Enrollment.create({ course: course._id, student: req.user._id });
  res.status(201).json(enrollment);
});

// DELETE /api/courses/:id/enroll
exports.unenroll = asyncHandler(async (req, res) => {
  const enrollment = await Enrollment.findOneAndDelete({ course: req.params.id, student: req.user._id });
  if (!enrollment) throw httpError(404, 'Bạn chưa ghi danh khóa học này');
  res.json({ message: 'Đã hủy ghi danh' });
});
