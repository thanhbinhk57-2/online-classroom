const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { isOrgEmail } = require('../utils/orgDomain');

const ROLES = ['admin', 'teacher', 'student'];
const STATUSES = ['available', 'busy', 'dnd', 'away'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Vui lòng nhập họ tên'], trim: true, maxlength: 100 },
    email: {
      type: String,
      required: [true, 'Vui lòng nhập email'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Email không hợp lệ'],
    },
    password: {
      type: String,
      required: [true, 'Vui lòng nhập mật khẩu'],
      minlength: [6, 'Mật khẩu tối thiểu 6 ký tự'],
      select: false,
    },
    role: { type: String, enum: ROLES, default: 'student' },
    isActive: { type: Boolean, default: true },
    avatar: { type: String, default: null }, // tên file ảnh đại diện (avatar-*) trong server/uploads
    // Trạng thái hiện diện tự chọn (giống Teams); chỉ hiển thị khi đang online
    status: { type: String, enum: STATUSES, default: 'available' },
    statusMessage: { type: String, trim: true, maxlength: [100, 'Lời nhắn trạng thái tối đa 100 ký tự'], default: '' },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = function matchPassword(plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    // Khách = email ngoài đuôi của trường (Teams ghi "(Khách)" cạnh tên)
    if (ret.email) ret.isGuest = !isOrgEmail(ret.email);
    return ret;
  },
});

const User = mongoose.model('User', userSchema);
User.ROLES = ROLES;
User.STATUSES = STATUSES;
module.exports = User;
