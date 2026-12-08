const router = require('express').Router();
const a = require('../controllers/assignmentController');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.use(protect);
router.put('/:id', authorize('teacher', 'admin'), a.updateAssignment);
router.delete('/:id', authorize('teacher', 'admin'), a.deleteAssignment);
router.post('/:id/submissions', authorize('student'), upload.single('file'), a.submit);
router.get('/:id/submissions', authorize('teacher', 'admin'), a.listSubmissions);

module.exports = router;
