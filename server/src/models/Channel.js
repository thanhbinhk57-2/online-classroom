const mongoose = require('mongoose');

// Kênh trong một lớp (giống channel của Teams). Mỗi lớp luôn có kênh "Chung" (isGeneral).
const channelSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    name: { type: String, required: [true, 'Vui lòng nhập tên kênh'], trim: true, maxlength: [50, 'Tên kênh tối đa 50 ký tự'] },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    isGeneral: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

channelSchema.index({ course: 1, name: 1 }, { unique: true, collation: { locale: 'vi', strength: 2 } });
// Mỗi lớp chỉ có đúng 1 kênh Chung
channelSchema.index({ course: 1, isGeneral: 1 }, { unique: true, partialFilterExpression: { isGeneral: true } });

module.exports = mongoose.model('Channel', channelSchema);
