/* Tạo thông báo: lưu MongoDB rồi đẩy realtime tới từng người nhận.
 * Lỗi khi gửi thông báo không được làm hỏng thao tác chính, nên chỉ ghi log.
 */
const Notification = require('../models/Notification');
const { emitToUsers } = require('../realtime/io');

const toJSON = (n, actor) => {
  const obj = n.toObject();
  delete obj.__v;
  delete obj.dedupeKey;
  if (actor) obj.actor = { _id: actor._id, name: actor.name };
  return obj;
};

/**
 * @param {string[]} userIds người nhận
 * @param {{type, title, body?, link?, actor?, dedupeKey?}} data  actor là User (bỏ qua chính họ)
 */
async function notify(userIds, data) {
  try {
    const actorId = data.actor ? String(data.actor._id) : null;
    const recipients = [...new Set(userIds.map(String))].filter((id) => id !== actorId);
    if (!recipients.length) return;

    const docs = recipients.map((user) => ({
      user,
      type: data.type,
      title: data.title,
      body: data.body || '',
      link: data.link || '',
      actor: actorId,
      ...(data.dedupeKey ? { dedupeKey: `${data.dedupeKey}:${user}` } : {}),
    }));

    // ordered:false: bản trùng dedupeKey bị bỏ qua, các bản khác vẫn được tạo
    let created;
    try {
      created = await Notification.insertMany(docs, { ordered: false });
    } catch (err) {
      if (err.code !== 11000 && !err.writeErrors) throw err;
      created = err.insertedDocs || [];
    }
    created.forEach((n) => emitToUsers([n.user], 'notification:new', toJSON(n, data.actor)));
  } catch (err) {
    console.error('Gửi thông báo thất bại:', err.message);
  }
}

module.exports = { notify, toJSON };
