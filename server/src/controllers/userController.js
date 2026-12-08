const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');

// GET /api/users?role=
exports.listUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.role) {
    if (!User.ROLES.includes(req.query.role)) throw httpError(400, 'Vai trò không hợp lệ');
    filter.role = req.query.role;
  }
  const users = await User.find(filter).sort({ createdAt: -1 });
  res.json(users);
});

// POST /api/users { name, email, role, password } — quản trị viên cấp tài khoản (sinh viên / giảng viên)
exports.createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role = 'student' } = req.body;
  if (!['student', 'teacher'].includes(role)) throw httpError(400, 'Chỉ cấp được tài khoản Sinh viên hoặc Giảng viên');
  if (!name || !email || !password) throw httpError(400, 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu');
  if (await User.exists({ email: String(email).toLowerCase().trim() })) throw httpError(409, 'Email đã được sử dụng');
  const user = await User.create({
    name, email, password, role,
  });
  res.status(201).json(user);
});

// PATCH /api/users/:id/status   body: { isActive?: boolean } (không gửi = đảo trạng thái)
exports.setStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'Không tìm thấy người dùng');
  if (user.role === 'admin') throw httpError(400, 'Không thể khóa tài khoản quản trị viên');

  user.isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : !user.isActive;
  await user.save();
  res.json(user);
});
