const router = require('express').Router();
const p = require('../controllers/postController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.put('/:id', p.updatePost);
router.delete('/:id', p.deletePost);
router.patch('/:id/pin', p.togglePin);
router.post('/:id/reactions', p.react);
router.post('/:id/comments', p.addComment);
router.delete('/:id/comments/:cid', p.deleteComment);
router.get('/:id/file', p.downloadFile);

module.exports = router;
