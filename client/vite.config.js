import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Khi dev, gọi /api sẽ được chuyển tiếp tới backend
    proxy: {
      '/api': 'http://localhost:5000',
      // Socket.IO (WebSocket) cho chat, thông báo, bảng tin realtime
      '/socket.io': { target: 'http://localhost:5000', ws: true },
    },
  },
});
