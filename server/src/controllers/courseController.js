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
const JoinRequest = require('../models/JoinRequest');
const mongoose = require('mongoose');
const { isOrgEmail } = require('../utils/orgDomain');
const { emitToUsers, isOnline, leaveCourseRoom } = require('../realtime/io');
const { notify } = require('../services/notify');
const { escapeRegex, vnRegex } = require('../utils/text');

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
  const requestCount = manage ? await JoinRequest.countDocuments({ course: course._id }) : undefined;
  const pendingRequest = !manage && !enrollment
    ? Boolean(await JoinRequest.exists({ course: course._id, student: req.user._id }))
    : false;

  res.json({
    course: data,
    canManage: manage,
    enrolled: Boolean(enrollment),
    completedMaterials: enrollment ? enrollment.completedMaterials : [],
    progress: enrollment ? await computeProgress(course, req.user._id, enrollment.completedMaterials) : null,
    assignmentCount,
    studentCount,
    requestCount,
    pendingRequest,
    needsApproval: req.user.role === 'student' && !isOrgEmail(req.user.email),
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
    JoinRequest.deleteMany({ course: course._id }),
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

/* Sinh viên xin vào lớp (mã lớp, link mời hoặc nút Ghi danh), giống Teams:
 * - email của trường (thành viên tổ chức): vào lớp ngay
 * - khách (email ngoài trường): tạo yêu cầu, chờ giảng viên duyệt
 * Trả về 'enrolled' (đã ở trong lớp), 'joined' (vừa vào) hoặc 'pending' (đang chờ duyệt). */
async function requestToJoin(course, user, how) {
  const pair = { course: course._id, student: user._id };
  if (await Enrollment.exists(pair)) return 'enrolled';

  if (isOrgEmail(user.email)) {
    try {
      await Enrollment.create(pair);
    } catch (err) {
      if (err.code !== 11000) throw err; // bấm 2 lần liên tiếp
      return 'enrolled';
    }
    await JoinRequest.deleteOne(pair);
    await notify([course.teacher], {
      type: 'join', actor: user, link: `/courses/${course._id}?tab=students`,
      title: `${user.name} đã tham gia ${course.title} ${how}`,
    });
    return 'joined';
  }

  let created = false;
  try {
    const r = await JoinRequest.updateOne(pair, { $setOnInsert: pair }, { upsert: true });
    created = r.upsertedCount > 0;
  } catch (err) {
    if (err.code !== 11000) throw err;
  }
  if (created) {
    emitToUsers([course.teacher], 'course:requests', { courseId: course._id });
    await notify([course.teacher], {
      type: 'join', actor: user, link: `/courses/${course._id}?tab=students`,
      title: `${user.name} (khách) xin tham gia lớp ${course.title}`,
    });
  }
  return 'pending';
}

const JOIN_STATUS_CODE = { joined: 201, pending: 202, enrolled: 200 };

// POST /api/courses/join { code } — sinh viên tham gia lớp bằng mã (kể cả lớp không hiện công khai)
exports.joinByCode = asyncHandler(async (req, res) => {
  const code = typeof req.body.code === 'string' ? req.body.code.trim().toUpperCase().replace(/\s+/g, '') : '';
  if (!code) throw httpError(400, 'Vui lòng nhập mã lớp');
  const course = await Course.findOne({ code });
  if (!course) throw httpError(404, 'Mã lớp không đúng hoặc đã được đổi');

  const status = await requestToJoin(course, req.user, 'bằng mã lớp');
  res.status(JOIN_STATUS_CODE[status]).json({
    courseId: course._id, title: course.title, status, alreadyEnrolled: status === 'enrolled',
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

// POST /api/courses/:id/enroll — ghi danh từ danh sách khóa học (khách thì thành yêu cầu chờ duyệt)
exports.enroll = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  if (!course.isOpen) throw httpError(400, 'Khóa học đã đóng ghi danh');
  const status = await requestToJoin(course, req.user, 'qua danh sách khóa học');
  if (status === 'enrolled') throw httpError(409, 'Bạn đã ghi danh khóa học này');
  res.status(JOIN_STATUS_CODE[status]).json({ courseId: course._id, status });
});

// DELETE /api/courses/:id/enroll
exports.unenroll = asyncHandler(async (req, res) => {
  const enrollment = await Enrollment.findOneAndDelete({ course: req.params.id, student: req.user._id });
  if (!enrollment) throw httpError(404, 'Bạn chưa ghi danh khóa học này');
  leaveCourseRoom(req.user._id, req.params.id);
  res.json({ message: 'Đã hủy ghi danh' });
});

/* ---------- Thành viên lớp kiểu Teams: link mời, thêm / xóa thành viên ---------- */

const normalizeCode = (raw) => (typeof raw === 'string' ? raw.trim().toUpperCase().replace(/\s+/g, '') : '');
const MAX_ADD = 100;

// GET /api/courses/join/:code — xem trước lớp từ link mời (chưa cần là thành viên)
exports.previewByCode = asyncHandler(async (req, res) => {
  const code = normalizeCode(req.params.code);
  const course = code && await populateCourse(Course.findOne({ code }).select('-materials'));
  if (!course) throw httpError(404, 'Link mời không đúng hoặc mã lớp đã được đổi');
  const [memberCount, enrolled, pending] = await Promise.all([
    Enrollment.countDocuments({ course: course._id }),
    Enrollment.exists({ course: course._id, student: req.user._id }),
    JoinRequest.exists({ course: course._id, student: req.user._id }),
  ]);
  res.json({
    courseId: course._id,
    title: course.title,
    description: course.description,
    category: course.category,
    teacher: course.teacher ? { _id: course.teacher._id, name: course.teacher.name } : null,
    memberCount,
    enrolled: Boolean(enrolled),
    pending: Boolean(pending),
    needsApproval: req.user.role === 'student' && !isOrgEmail(req.user.email),
    canManage: canManage(course, req.user),
  });
});

// GET /api/courses/:id/candidates?q= — tìm sinh viên chưa ở trong lớp để thêm vào
exports.searchCandidates = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  assertManage(course, req.user);
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q.length < 2) return res.json([]);
  const enrolled = await Enrollment.find({ course: course._id }).distinct('student');
  const users = await User.find({
    _id: { $nin: enrolled },
    role: 'student',
    isActive: true,
    $or: [{ name: vnRegex(q) }, { email: new RegExp(escapeRegex(q), 'i') }],
  })
    .select('name email avatar')
    .sort({ name: 1 })
    .limit(8);
  res.json(users);
});

// POST /api/courses/:id/members { userIds?: [], emails?: [] } — giảng viên thêm sinh viên vào lớp
exports.addMembers = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  assertManage(course, req.user);

  const ids = (Array.isArray(req.body.userIds) ? req.body.userIds : [])
    .map(String).filter((id) => mongoose.isValidObjectId(id));
  const emails = [...new Set((Array.isArray(req.body.emails) ? req.body.emails : [])
    .map((e) => String(e).trim().toLowerCase()).filter(Boolean))];
  if (!ids.length && !emails.length) throw httpError(400, 'Chọn ít nhất một sinh viên để thêm');
  if (ids.length + emails.length > MAX_ADD) throw httpError(400, `Mỗi lần thêm tối đa ${MAX_ADD} người`);

  const users = await User.find({ $or: [{ _id: { $in: ids } }, { email: { $in: emails } }] })
    .select('name email role isActive avatar');
  const skipped = [];
  const foundEmails = new Set(users.map((u) => u.email));
  emails.filter((e) => !foundEmails.has(e)).forEach((email) => skipped.push({ email, reason: 'Chưa có tài khoản' }));

  const already = new Set((await Enrollment.find({ course: course._id, student: { $in: users.map((u) => u._id) } })
    .distinct('student')).map(String));
  const toAdd = [];
  users.forEach((u) => {
    const who = { _id: u._id, name: u.name, email: u.email };
    if (u.role !== 'student') skipped.push({ ...who, reason: 'Không phải tài khoản sinh viên' });
    else if (!u.isActive) skipped.push({ ...who, reason: 'Tài khoản đã bị khóa' });
    else if (already.has(String(u._id))) skipped.push({ ...who, reason: 'Đã ở trong lớp' });
    else toAdd.push(u);
  });

  if (toAdd.length) {
    try {
      await Enrollment.insertMany(toAdd.map((u) => ({ course: course._id, student: u._id })), { ordered: false });
    } catch (err) {
      if (err.code !== 11000 && !err.writeErrors) throw err; // thêm trùng cùng lúc: bỏ qua bản trùng
    }
    // Giảng viên tự thêm ai thì yêu cầu tham gia đang chờ của người đó coi như đã duyệt
    await JoinRequest.deleteMany({ course: course._id, student: { $in: toAdd.map((u) => u._id) } });
  }
  res.status(201).json({
    added: toAdd.map((u) => ({ _id: u._id, name: u.name, email: u.email, avatar: u.avatar })),
    skipped,
  });

  if (!toAdd.length) return;
  const addedIds = toAdd.map((u) => u._id);
  emitToUsers(addedIds, 'course:membership', { courseId: course._id, joined: true });
  await notify(addedIds, {
    type: 'join', actor: req.user, link: `/courses/${course._id}`,
    title: `${req.user.name} đã thêm bạn vào lớp ${course.title}`,
  });
});

// DELETE /api/courses/:id/members/:userId — giảng viên xóa sinh viên khỏi lớp
exports.removeMember = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  assertManage(course, req.user);
  if (!mongoose.isValidObjectId(req.params.userId)) throw httpError(400, 'Mã người dùng không hợp lệ');
  const enrollment = await Enrollment.findOneAndDelete({ course: course._id, student: req.params.userId });
  if (!enrollment) throw httpError(404, 'Sinh viên này không ở trong lớp');
  res.json({ message: 'Đã xóa khỏi lớp' });
  leaveCourseRoom(req.params.userId, course._id);
  emitToUsers([req.params.userId], 'course:membership', { courseId: course._id, joined: false });
});

/* ---------- Yêu cầu tham gia của khách: giảng viên duyệt / từ chối ---------- */

const assertUserId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw httpError(400, 'Mã người dùng không hợp lệ');
};

// GET /api/courses/:id/requests — danh sách khách đang xin vào lớp
exports.listRequests = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  assertManage(course, req.user);
  const list = await JoinRequest.find({ course: course._id })
    .sort({ createdAt: 1 })
    .populate('student', 'name email avatar isActive');
  res.json(list.filter((r) => r.student).map((r) => ({ _id: r._id, student: r.student, requestedAt: r.createdAt })));
});

// POST /api/courses/:id/requests/:userId — duyệt: khách thành sinh viên của lớp
exports.approveRequest = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  assertManage(course, req.user);
  assertUserId(req.params.userId);
  const request = await JoinRequest.findOneAndDelete({ course: course._id, student: req.params.userId });
  if (!request) throw httpError(404, 'Yêu cầu không còn nữa (sinh viên đã hủy hoặc đã được xử lý)');
  const student = await User.findById(req.params.userId).select('name email avatar isActive role');
  if (!student || student.role !== 'student') throw httpError(404, 'Không tìm thấy sinh viên');
  if (!student.isActive) throw httpError(400, 'Tài khoản này đã bị khóa nên không thể vào lớp');
  try {
    await Enrollment.create({ course: course._id, student: student._id });
  } catch (err) {
    if (err.code !== 11000) throw err;
  }
  res.json({ message: 'Đã duyệt', student });

  emitToUsers([student._id], 'course:membership', { courseId: course._id, joined: true });
  await notify([student._id], {
    type: 'join', actor: req.user, link: `/courses/${course._id}`,
    title: `${req.user.name} đã duyệt yêu cầu tham gia lớp ${course.title} của bạn`,
  });
});

// DELETE /api/courses/:id/requests/:userId — từ chối yêu cầu
exports.rejectRequest = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  assertManage(course, req.user);
  assertUserId(req.params.userId);
  const request = await JoinRequest.findOneAndDelete({ course: course._id, student: req.params.userId });
  if (!request) throw httpError(404, 'Yêu cầu không còn nữa (sinh viên đã hủy hoặc đã được xử lý)');
  res.json({ message: 'Đã từ chối' });

  emitToUsers([req.params.userId], 'course:membership', { courseId: course._id, joined: false });
  await notify([req.params.userId], {
    type: 'join', actor: req.user, link: '/my-courses',
    title: `Yêu cầu tham gia lớp ${course.title} của bạn không được duyệt`,
  });
});

// DELETE /api/courses/:id/request — sinh viên tự hủy yêu cầu của mình
exports.cancelRequest = asyncHandler(async (req, res) => {
  const course = await getCourseOr404(req.params.id);
  const request = await JoinRequest.findOneAndDelete({ course: course._id, student: req.user._id });
  if (!request) throw httpError(404, 'Bạn không có yêu cầu nào đang chờ ở lớp này');
  res.json({ message: 'Đã hủy yêu cầu' });
  emitToUsers([course.teacher], 'course:requests', { courseId: course._id });
});

// GET /api/courses/mine/requests — các lớp sinh viên đang chờ duyệt
exports.myRequests = asyncHandler(async (req, res) => {
  const list = await JoinRequest.find({ student: req.user._id })
    .sort({ createdAt: -1 })
    .populate({ path: 'course', select: 'title teacher', populate: { path: 'teacher', select: 'name' } });
  res.json(list.filter((r) => r.course).map((r) => ({
    courseId: r.course._id,
    title: r.course.title,
    teacher: r.course.teacher ? r.course.teacher.name : null,
    requestedAt: r.createdAt,
  })));
});
