// Bọc controller async để lỗi được chuyển tới middleware xử lý lỗi tập trung
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
