const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const { httpError } = require('./httpError');

const idOf = (ref) => String(ref && ref._id ? ref._id : ref);

const getCourseOr404 = async (id) => {
  const course = await Course.findById(id);
  if (!course) throw httpError(404, 'Không tìm thấy khóa học');
  return course;
};

const isOwner = (course, user) => idOf(course.teacher) === String(user._id);
const canManage = (course, user) => user.role === 'admin' || isOwner(course, user);

const assertManage = (course, user) => {
  if (!canManage(course, user)) {
    throw httpError(403, 'Chỉ giảng viên phụ trách khóa học hoặc admin mới được thực hiện');
  }
};

const findEnrollment = (course, user) => {
  if (user.role !== 'student') return null;
  return Enrollment.findOne({ course: course._id, student: user._id });
};

// Chủ khóa/admin hoặc sinh viên đã ghi danh mới xem được nội dung. Trả về enrollment (nếu là SV)
const assertCanView = async (course, user) => {
  if (canManage(course, user)) return null;
  const enrollment = await findEnrollment(course, user);
  if (!enrollment) throw httpError(403, 'Bạn cần ghi danh khóa học để truy cập nội dung');
  return enrollment;
};

const requireEnrollment = async (course, user) => {
  const enrollment = await findEnrollment(course, user);
  if (!enrollment) throw httpError(403, 'Bạn chưa ghi danh khóa học này');
  return enrollment;
};

// Thành viên lớp = giảng viên phụ trách + sinh viên đã ghi danh (dạng chuỗi id)
const courseMemberIds = async (course) => {
  const students = await Enrollment.find({ course: course._id }).distinct('student');
  return [...new Set([idOf(course.teacher), ...students.map(String)])];
};

module.exports = {
  idOf, getCourseOr404, isOwner, canManage, assertManage, findEnrollment, assertCanView, requireEnrollment,
  courseMemberIds,
};
