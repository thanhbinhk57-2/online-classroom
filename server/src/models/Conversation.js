const mongoose = require('mongoose');

// Cuộc trò chuyện: 1-1 (direct) hoặc nhóm (group)
const conversationSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['direct', 'group'], required: true },
    name: { type: String, trim: true, maxlength: 100 }, // chỉ dùng cho nhóm
    // directKey = 2 userId đã sắp xếp, đảm bảo mỗi cặp chỉ có 1 cuộc trò chuyện 1-1
    directKey: { type: String },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members: [
      {
        _id: false,
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        lastReadAt: { type: Date, default: null },
      },
    ],
    // Phòng Jitsi cho cuộc gọi video trong cuộc trò chuyện (tạo khi gọi lần đầu)
    callRoom: { type: String, select: false },
    callStartedAt: { type: Date, default: null },
    lastMessage: {
      text: { type: String },
      sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      at: { type: Date },
    },
  },
  { timestamps: true }
);

conversationSchema.index({ 'members.user': 1, updatedAt: -1 });
conversationSchema.index({ directKey: 1 }, { unique: true, partialFilterExpression: { directKey: { $type: 'string' } } });

module.exports = mongoose.model('Conversation', conversationSchema);
