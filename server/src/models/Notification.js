const mongoose = require('mongoose');

const TYPES = ['assignment', 'graded', 'post', 'mention', 'comment', 'meeting', 'deadline', 'join'];

// Thông báo (Activity feed)
const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: TYPES, required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    title: { type: String, required: true, maxlength: 300 },
    body: { type: String, maxlength: 500, default: '' },
    link: { type: String, default: '' }, // đường dẫn trên frontend
    read: { type: Boolean, default: false },
    // Khóa chống tạo trùng (vd. nhắc hạn nộp chỉ gửi 1 lần cho mỗi SV/bài tập)
    dedupeKey: { type: String },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, read: 1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } });

const Notification = mongoose.model('Notification', notificationSchema);
Notification.TYPES = TYPES;
module.exports = Notification;
