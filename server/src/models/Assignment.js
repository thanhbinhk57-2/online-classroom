const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    title: { type: String, required: [true, 'Vui lòng nhập tiêu đề bài tập'], trim: true, maxlength: 200 },
    description: { type: String, trim: true, default: '' },
    dueDate: { type: Date, required: [true, 'Vui lòng chọn hạn nộp'] },
    maxScore: { type: Number, default: 10, min: [1, 'Điểm tối đa phải lớn hơn 0'] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Assignment', assignmentSchema);
