const router = require('express').Router();
const c = require('../controllers/chatController');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.use(protect);
router.get('/contacts', c.contacts);
router.get('/unread', c.unreadTotal);
router.get('/conversations', c.listConversations);
router.post('/conversations', c.createConversation);
router.get('/conversations/:id/messages', c.listMessages);
router.post('/conversations/:id/messages', upload.single('file'), c.sendMessage);
router.post('/conversations/:id/read', c.markRead);
router.get('/messages/:id/file', c.downloadFile);

module.exports = router;
