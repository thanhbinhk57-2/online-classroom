const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');

// Xác thực JWT, nạp req.user; tài khoản bị khóa không được gọi API
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw httpError(401, 'Bạn chưa đăng nhập');

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw httpError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
  }

  const user = await User.findById(payload.id);
  if (!user) throw httpError(401, 'Tài khoản không tồn tại');
  if (!user.isActive) throw httpError(403, 'Tài khoản đã bị khóa', 'ACCOUNT_LOCKED');

  req.user = user;
  next();
});

// Phân quyền theo vai trò
const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return next(httpError(403, 'Bạn không có quyền thực hiện thao tác này'));
  }
  next();
};

module.exports = { protect, authorize };
