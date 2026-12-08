const multer = require('multer');
const { HttpError, httpError } = require('../utils/httpError');
const { removeFile } = require('../utils/files');
const { MAX_SIZE_MB } = require('./upload');

const notFound = (req, res, next) => next(httpError(404, `Không tìm thấy ${req.method} ${req.originalUrl}`));

// Middleware xử lý lỗi tập trung: luôn trả về { message } với mã HTTP phù hợp
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = err.status || err.statusCode || 500;
  let message = err.message || 'Lỗi máy chủ';

  if (err.name === 'CastError') {
    status = 400;
    message = 'ID không hợp lệ';
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyValue || {})[0];
    message = field === 'email' ? 'Email đã được sử dụng' : field === 'name' ? 'Tên đã tồn tại' : 'Dữ liệu bị trùng';
  } else if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? `File vượt quá ${MAX_SIZE_MB}MB` : `Lỗi upload: ${err.message}`;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Dữ liệu JSON không hợp lệ';
  }

  // Request lỗi thì xóa file vừa upload để không để lại file rác
  if (req.file) removeFile(req.file.filename);

  if (status >= 500) {
    console.error(err);
    if (process.env.NODE_ENV === 'production') message = 'Lỗi máy chủ';
  }

  const body = { message };
  if (err instanceof HttpError && err.code) body.code = err.code;
  res.status(status).json(body);
};

module.exports = { notFound, errorHandler };
