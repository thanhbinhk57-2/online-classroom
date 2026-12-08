import { useEffect, useState } from 'react';
import api from '../api/client';

// File (ảnh) chỉ tải được kèm token -> tải dạng blob rồi tạo object URL để hiển thị
export default function useAuthBlobUrl(url) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    if (!url) return undefined;
    let href = null;
    let cancelled = false;
    api
      .get(url.replace(/^\/api/, ''), { responseType: 'blob' })
      .then((res) => {
        if (cancelled) return;
        href = URL.createObjectURL(res.data);
        setSrc(href);
      })
      .catch(() => setSrc(null));
    return () => {
      cancelled = true;
      if (href) URL.revokeObjectURL(href);
    };
  }, [url]);
  return src;
}
