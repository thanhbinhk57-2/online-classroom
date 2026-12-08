const router = require('express').Router();
const m = require('../controllers/meetingController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/:id/join', m.joinMeeting);
router.delete('/:id', authorize('teacher', 'admin'), m.deleteMeeting);

module.exports = router;
