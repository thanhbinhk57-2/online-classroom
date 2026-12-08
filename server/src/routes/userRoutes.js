const router = require('express').Router();
const { listUsers, setStatus } = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));
router.get('/', listUsers);
router.patch('/:id/status', setStatus);

module.exports = router;
