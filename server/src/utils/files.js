const fs = require('fs');
const path = require('path');
const { UPLOAD_DIR } = require('../config/paths');
const { httpError } = require('./httpError');

// Đường dẫn tuyệt đối của file đã lưu (basename để chặn path traversal)
const uploadPath = (storedName) => path.join(UPLOAD_DIR, path.basename(String(storedName)));

const removeFile = (storedName) => {
  if (!storedName) return;
  fs.unlink(uploadPath(storedName), () => {});
};

const sendStoredFile = (res, storedName, downloadName) => {
  const full = storedName && uploadPath(storedName);
  if (!full || !fs.existsSync(full)) throw httpError(404, 'File không còn tồn tại trên máy chủ');
  res.download(full, downloadName || path.basename(full));
};

module.exports = { uploadPath, removeFile, sendStoredFile };
