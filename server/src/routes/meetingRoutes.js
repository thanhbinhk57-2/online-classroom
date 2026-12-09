const router = require('express').Router();
const m = require('../controllers/meetingController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/:id/join', m.joinMeeting);
// Điều khiển phòng họp: controller kiểm tra thêm đúng giảng viên phụ trách lớp
router.patch('/:id/controls', authorize('teacher', 'admin'), m.updateControls);
router.post('/:id/moderate', authorize('teacher', 'admin'), m.moderate);
router.delete('/:id', authorize('teacher', 'admin'), m.deleteMeeting);

module.exports = router;
