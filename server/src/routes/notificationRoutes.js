const router = require('express').Router();
const n = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/', n.list);
router.post('/read-all', n.markAllRead);
router.patch('/:id/read', n.markRead);

module.exports = router;
