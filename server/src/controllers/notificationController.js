const Notification = require('../models/Notification');
const asyncHandler = require('../utils/asyncHandler');
const { httpError } = require('../utils/httpError');

// GET /api/notifications?before=<ISO>&unreadOnly=true
exports.list = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.unreadOnly === 'true') filter.read = false;
  if (req.query.before) {
    const before = new Date(req.query.before);
    if (Number.isNaN(before.getTime())) throw httpError(400, 'Tham số before không hợp lệ');
    filter.createdAt = { $lt: before };
  }
  const limit = Math.min(Number(req.query.limit) || 20, 50);
  const [items, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(limit + 1).populate('actor', 'name').select('-dedupeKey -__v'),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);
  res.json({ items: items.slice(0, limit), hasMore: items.length > limit, unread });
});

// PATCH /api/notifications/:id/read
exports.markRead = asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { read: true },
    { new: true }
  );
  if (!n) throw httpError(404, 'Không tìm thấy thông báo');
  res.json({ _id: n._id, read: true });
});

// POST /api/notifications/read-all
exports.markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ message: 'Đã đánh dấu tất cả là đã đọc' });
});
