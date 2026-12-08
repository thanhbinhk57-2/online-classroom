const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { UPLOAD_DIR } = require('../config/paths');
const { httpError } = require('../utils/httpError');

const ALLOWED_EXT = [
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.zip', '.rar', '.7z', '.txt', '.md', '.png', '.jpg', '.jpeg',
];
const MAX_SIZE_MB = 20;

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Trình duyệt gửi tên file UTF-8 nhưng multer đọc như latin1 -> tên tiếng Việt bị lỗi font
const fixFileName = (name) => {
  if (/[^\u0000-ÿ]/.test(name)) return name;
  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return decoded.includes('�') ? name : decoded;
};

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_SIZE_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    file.originalname = fixFileName(file.originalname);
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) {
      return cb(httpError(400, `Định dạng file không được hỗ trợ (cho phép: ${ALLOWED_EXT.join(', ')})`));
    }
    cb(null, true);
  },
});

// Ảnh đại diện: chỉ ảnh, tối đa 2MB, tên file bắt đầu bằng "avatar-" (được phục vụ công khai qua /api/avatars)
const AVATAR_EXT = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
const AVATAR_MAX_MB = 2;
const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `avatar-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: AVATAR_MAX_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!AVATAR_EXT.includes(ext) || !file.mimetype.startsWith('image/')) {
      return cb(httpError(400, `Ảnh đại diện phải là ảnh (${AVATAR_EXT.join(', ')}), tối đa ${AVATAR_MAX_MB}MB`));
    }
    cb(null, true);
  },
});

module.exports = upload;
module.exports.MAX_SIZE_MB = MAX_SIZE_MB;
module.exports.avatarUpload = avatarUpload;
module.exports.AVATAR_MAX_MB = AVATAR_MAX_MB;
