const crypto = require('crypto');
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
    // Mã lớp để sinh viên tham gia nhanh (giống mã nhóm của Teams). Chỉ giảng viên / admin thấy.
    code: { type: String, uppercase: true, trim: true },
    materials: [materialSchema],
  },
  { timestamps: true }
);

// Bỏ các ký tự dễ nhầm (0/O, 1/I/L)
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
courseSchema.statics.generateCode = () =>
  Array.from(crypto.randomBytes(6), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');

courseSchema.pre('validate', function ensureCode() {
  if (!this.code) this.code = this.constructor.generateCode();
});

courseSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });
courseSchema.index({ teacher: 1 });
courseSchema.index({ isOpen: 1, category: 1 });

module.exports = mongoose.model('Course', courseSchema);
