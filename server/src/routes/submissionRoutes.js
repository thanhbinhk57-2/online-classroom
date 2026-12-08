const router = require('express').Router();
const s = require('../controllers/submissionController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/mine', authorize('student'), s.mySubmissions);
router.put('/:id/grade', authorize('teacher', 'admin'), s.grade);
router.get('/:id/file', s.downloadFile);

module.exports = router;
