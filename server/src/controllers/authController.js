const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const signToken = require('../utils/token');
const fs = require('fs');
const path = require('path');
const { removeFile, uploadPath } = require('../utils/files');
const { setPresenceStatus, broadcastProfile } = require('../realtime/io');

const authResponse = (user) => ({ token: signToken(user), user });

// POST /api/auth/register — chỉ tạo được student/teacher
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, role = 'student' } = req.body;
  if (!['student', 'teacher'].includes(role)) {
    throw httpError(400, 'Chỉ được đăng ký vai trò Sinh viên hoặc Giảng viên');
  }
  if (!name || !email || !password) throw httpError(400, 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu');

  const exists = await User.exists({ email: String(email).toLowerCase().trim() });
  if (exists) throw httpError(409, 'Email đã được sử dụng');

  const user = await User.create({ name, email, password, role });
  res.status(201).json(authResponse(user));
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw httpError(400, 'Vui lòng nhập email và mật khẩu');

  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
  if (!user || !(await user.matchPassword(String(password)))) {
    throw httpError(401, 'Email hoặc mật khẩu không đúng');
  }
  if (!user.isActive) throw httpError(403, 'Tài khoản đã bị khóa', 'ACCOUNT_LOCKED');

  res.json(authResponse(user));
});

// GET /api/auth/me
exports.me = (req, res) => res.json({ user: req.user });

// PUT /api/auth/me { name?, statusMessage? } — sửa hồ sơ
exports.updateMe = asyncHandler(async (req, res) => {
  const { name, statusMessage } = req.body;
  if (name !== undefined) {
    if (!String(name).trim()) throw httpError(400, 'Vui lòng nhập họ tên');
    req.user.name = String(name).trim();
  }
  if (statusMessage !== undefined) req.user.statusMessage = String(statusMessage);
  await req.user.save();
  broadcastProfile(req.user);
  res.json({ user: req.user });
});

// PUT /api/auth/me/status { status } — Có mặt / Bận / Không làm phiền / Vắng mặt
exports.setStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!User.STATUSES.includes(status)) throw httpError(400, 'Trạng thái không hợp lệ');
  req.user.status = status;
  await req.user.save();
  setPresenceStatus(req.user._id, status);
  res.json({ user: req.user });
});

// PUT /api/auth/me/password { currentPassword, newPassword }
exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) throw httpError(400, 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới');
  if (String(newPassword).length < 6) throw httpError(400, 'Mật khẩu mới tối thiểu 6 ký tự');

  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.matchPassword(String(currentPassword)))) throw httpError(400, 'Mật khẩu hiện tại không đúng');
  if (await user.matchPassword(String(newPassword))) throw httpError(400, 'Mật khẩu mới phải khác mật khẩu hiện tại');

  user.password = String(newPassword);
  await user.save();
  // Trả token mới để phiên hiện tại tiếp tục dùng được
  res.json({ message: 'Đã đổi mật khẩu', ...authResponse(user) });
});

// POST /api/auth/me/avatar (multipart: avatar) — thay ảnh đại diện
exports.uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw httpError(400, 'Vui lòng chọn ảnh');
  const old = req.user.avatar;
  req.user.avatar = req.file.filename;
  await req.user.save();
  removeFile(old);
  broadcastProfile(req.user);
  res.json({ user: req.user });
});

// DELETE /api/auth/me/avatar — dùng lại ảnh chữ cái đầu
exports.removeAvatar = asyncHandler(async (req, res) => {
  removeFile(req.user.avatar);
  req.user.avatar = null;
  await req.user.save();
  broadcastProfile(req.user);
  res.json({ user: req.user });
});

// GET /api/avatars/:file — ảnh đại diện (công khai, chỉ file avatar-*, không lộ file khác trong uploads)
exports.serveAvatar = (req, res, next) => {
  const name = path.basename(String(req.params.file));
  if (!/^avatar-[\w-]+\.(png|jpe?g|webp|gif)$/i.test(name)) return next(httpError(404, 'Không tìm thấy ảnh'));
  const full = uploadPath(name);
  if (!fs.existsSync(full)) return next(httpError(404, 'Không tìm thấy ảnh'));
  res.set('Cache-Control', 'public, max-age=604800, immutable'); // tên file đổi mỗi lần tải ảnh mới
  return res.sendFile(full);
};
