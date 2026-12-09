import { useEffect, useRef, useState } from 'react';

// Nạp script Jitsi IFrame API một lần cho mỗi domain
const loaded = {};
const loadJitsi = (domain) => {
  if (window.JitsiMeetExternalAPI) return Promise.resolve(window.JitsiMeetExternalAPI);
  if (!loaded[domain]) {
    loaded[domain] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = `https://${domain}/external_api.js`;
      s.async = true;
      s.onload = () => resolve(window.JitsiMeetExternalAPI);
      s.onerror = () => {
        delete loaded[domain];
        reject(new Error('Không tải được Jitsi. Kiểm tra kết nối mạng.'));
      };
      document.body.appendChild(s);
    });
  }
  return loaded[domain];
};

/* Khung video Jitsi nhúng trong trang (dùng cho buổi họp của lớp và cuộc gọi trong chat).
 * onClose: gọi khi người dùng bấm rời phòng.
 * onApi: nhận đối tượng Jitsi IFrame API sau khi tạo (và null khi gỡ) để trang cha điều khiển mic / chia sẻ màn hình. */
export default function JitsiFrame({
  domain, roomName, subject, user, muted = false, onClose, onApi, className = 'h-[75vh]',
}) {
  const containerRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const apiRef = useRef(onApi);
  apiRef.current = onApi;
  const [error, setError] = useState('');

  useEffect(() => {
    let api;
    let cancelled = false;
    loadJitsi(domain)
      .then((JitsiAPI) => {
        if (cancelled || !containerRef.current) return;
        api = new JitsiAPI(domain, {
          roomName,
          parentNode: containerRef.current,
          width: '100%',
          height: '100%',
          userInfo: { displayName: user?.name, email: user?.email },
          configOverwrite: {
            subject,
            prejoinPageEnabled: true,
            startWithAudioMuted: muted,
            disableDeepLinking: true,
          },
          interfaceConfigOverwrite: { MOBILE_APP_PROMO: false },
        });
        api.addListener('readyToClose', () => closeRef.current?.());
        apiRef.current?.(api);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
      if (api) {
        apiRef.current?.(null);
        api.dispose();
      }
    };
  }, [domain, roomName, subject, user?.name, user?.email, muted]);

  if (error) return <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>;
  return <div ref={containerRef} className={`${className} overflow-hidden rounded-xl border border-slate-200 bg-slate-900`} />;
}
