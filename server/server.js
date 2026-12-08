require('dotenv').config();
const http = require('http');
const app = require('./src/app');
const connectDB = require('./src/config/db');
const realtime = require('./src/realtime/io');
const { startReminders } = require('./src/services/reminders');

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
  console.error('Thiếu JWT_SECRET trong file .env');
  process.exit(1);
}

connectDB().then(() => {
  // HTTP server dùng chung cho REST API (Express) và realtime (Socket.IO)
  const server = http.createServer(app);
  realtime.init(server, app.corsOrigin);
  startReminders();
  server.listen(PORT, () => console.log(`API + realtime chạy tại http://localhost:${PORT}`));
});
