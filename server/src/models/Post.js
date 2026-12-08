const mongoose = require('mongoose');

const REACTIONS = ['like', 'love', 'haha', 'wow', 'clap'];

const commentSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: [true, 'Vui lòng nhập bình luận'], trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

// Bài đăng trên bảng tin của khóa học (kiểu "kênh" trong Teams)
const postSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    channel: { type: mongoose.Schema.Types.ObjectId, ref: 'Channel', default: null },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: [true, 'Vui lòng nhập nội dung'], trim: true, maxlength: 5000 },
    isAnnouncement: { type: Boolean, default: false },
    pinned: { type: Boolean, default: false },
    mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    file: { type: String }, // tên file lưu trong server/uploads
    fileName: { type: String },
    fileSize: { type: Number },
    reactions: [
      {
        _id: false,
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        type: { type: String, enum: REACTIONS, required: true },
      },
    ],
    comments: [commentSchema],
  },
  { timestamps: true }
);

postSchema.index({ course: 1, pinned: -1, createdAt: -1 });
postSchema.index({ channel: 1, pinned: -1, createdAt: -1 });

const Post = mongoose.model('Post', postSchema);
Post.REACTIONS = REACTIONS;
module.exports = Post;
