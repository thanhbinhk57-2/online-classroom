const mongoose = require('mongoose');

// Buổi học / họp trực tuyến của khóa học (phòng họp Jitsi)
const meetingSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    title: { type: String, required: [true, 'Vui lòng nhập tiêu đề buổi họp'], trim: true, maxlength: 200 },
    description: { type: String, trim: true, default: '' },
    startAt: { type: Date, required: [true, 'Vui lòng chọn thời gian bắt đầu'] },
    durationMin: { type: Number, default: 60, min: [5, 'Thời lượng tối thiểu 5 phút'], max: [480, 'Thời lượng tối đa 8 giờ'] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Tên phòng ngẫu nhiên, chỉ trả về cho người có quyền vào lớp
    roomName: { type: String, required: true, select: false },
  },
  { timestamps: true }
);

meetingSchema.index({ course: 1, startAt: 1 });
meetingSchema.index({ startAt: 1 });

module.exports = mongoose.model('Meeting', meetingSchema);
