const router = require('express').Router();
const a = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { avatarUpload } = require('../middleware/upload');

router.get('/config', a.config);
router.post('/register', a.register);
router.post('/login', a.login);
router.get('/me', protect, a.me);
router.put('/me', protect, a.updateMe);
router.put('/me/status', protect, a.setStatus);
router.put('/me/password', protect, a.changePassword);
router.post('/me/avatar', protect, avatarUpload.single('avatar'), a.uploadAvatar);
router.delete('/me/avatar', protect, a.removeAvatar);

module.exports = router;
