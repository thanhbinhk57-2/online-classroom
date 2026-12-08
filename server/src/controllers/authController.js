const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');
const signToken = require('../utils/token');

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
