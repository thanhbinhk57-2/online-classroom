const mongoose = require('mongoose');

const REACTIONS = ['like', 'love', 'haha', 'wow', 'sad'];

const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // text: tin nhắn thường; call: tin hệ thống "đã bắt đầu cuộc gọi"
    kind: { type: String, enum: ['text', 'call'], default: 'text' },
    text: { type: String, trim: true, maxlength: 5000, default: '' },
    file: { type: String }, // tên file lưu trong server/uploads
    fileName: { type: String },
    fileSize: { type: Number },
    replyTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null }, // trả lời (trích dẫn) một tin
    mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    reactions: [
      {
        _id: false,
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        type: { type: String, enum: REACTIONS, required: true },
      },
    ],
    editedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null }, // thu hồi: giữ chỗ trong luồng nhưng xóa nội dung
  },
  { timestamps: true }
);

messageSchema.index({ conversation: 1, createdAt: -1 });

const Message = mongoose.model('Message', messageSchema);
Message.REACTIONS = REACTIONS;
module.exports = Message;
