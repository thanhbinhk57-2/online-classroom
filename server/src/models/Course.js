const mongoose = require('mongoose');

// Tài liệu học được nhúng trong Course vì luôn được truy xuất cùng khóa học.
// type: 'pdf'  -> tệp tải lên (PDF, Office, ZIP...), lưu tên file trong `file`
//       'video'-> link video trong `url`
//       'text' -> bài đọc dạng văn bản trong `content`
const materialSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Vui lòng nhập tiêu đề tài liệu'], trim: true },
    type: { type: String, enum: ['pdf', 'video', 'text'], required: true },
    url: { type: String, trim: true },
    content: { type: String },
    file: { type: String }, // tên file lưu trong server/uploads
    fileName: { type: String }, // tên gốc để tải về
    fileSize: { type: Number },
  },
  { timestamps: true }
);

const courseSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Vui lòng nhập tên khóa học'], trim: true, maxlength: 200 },
    description: { type: String, trim: true, default: '' },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isOpen: { type: Boolean, default: true },
    materials: [materialSchema],
  },
  { timestamps: true }
);

courseSchema.index({ teacher: 1 });
courseSchema.index({ isOpen: 1, category: 1 });

module.exports = mongoose.model('Course', courseSchema);
