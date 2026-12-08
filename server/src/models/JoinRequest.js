const mongoose = require('mongoose');

// Yêu cầu tham gia lớp của tài khoản khách (email ngoài trường), chờ giảng viên duyệt.
// Duyệt thì tạo Enrollment rồi xóa yêu cầu; từ chối hoặc sinh viên tự hủy thì xóa yêu cầu.
const joinRequestSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

joinRequestSchema.index({ course: 1, student: 1 }, { unique: true });
joinRequestSchema.index({ student: 1 });

module.exports = mongoose.model('JoinRequest', joinRequestSchema);
