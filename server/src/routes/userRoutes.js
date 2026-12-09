const path = require('path');
const multer = require('multer');
const router = require('express').Router();
const {
  listUsers, createUser, setStatus, importUsers, importTemplate,
} = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');
const { httpError } = require('../utils/httpError');

// File Excel nhập tài khoản chỉ đọc trong bộ nhớ, không lưu xuống ổ đĩa
const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (path.extname(file.originalname).toLowerCase() !== '.xlsx') {
      return cb(httpError(400, 'Chỉ nhận file Excel .xlsx (tối đa 2MB)'));
    }
    cb(null, true);
  },
});

router.use(protect, authorize('admin'));
router.get('/', listUsers);
router.post('/', createUser);
router.get('/import/template', importTemplate);
router.post('/import', (req, res, next) => excelUpload.single('file')(req, res, (err) => {
  next(err && err.code === 'LIMIT_FILE_SIZE' ? httpError(400, 'File Excel tối đa 2MB') : err);
}), importUsers);
router.patch('/:id/status', setStatus);

module.exports = router;
