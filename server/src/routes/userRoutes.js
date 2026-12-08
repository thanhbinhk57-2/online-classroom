const router = require('express').Router();
const { listUsers, createUser, setStatus } = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));
router.get('/', listUsers);
router.post('/', createUser);
router.patch('/:id/status', setStatus);

module.exports = router;
