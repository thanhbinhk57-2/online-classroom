const router = require('express').Router();
const c = require('../controllers/channelController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('teacher', 'admin'));
router.put('/:id', c.updateChannel);
router.delete('/:id', c.deleteChannel);

module.exports = router;
