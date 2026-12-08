const path = require('path');

// Thư mục lưu file upload: server/uploads (không phục vụ tĩnh — tải qua API có kiểm tra quyền)
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');

module.exports = { UPLOAD_DIR };
