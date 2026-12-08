import axios from 'axios';

export const API_BASE = `${import.meta.env.VITE_API_URL || ''}/api`;

const api = axios.create({ baseURL: API_BASE });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Đăng xuất tự động khi token hết hạn hoặc tài khoản bị khóa
export function setupInterceptors(store, logoutAction) {
  api.interceptors.response.use(
    (res) => res,
    (err) => {
      const status = err.response?.status;
      const code = err.response?.data?.code;
      if ((status === 401 && store.getState().auth.token) || code === 'ACCOUNT_LOCKED') {
        store.dispatch(logoutAction());
      }
      return Promise.reject(err);
    }
  );
}

export const errorMessage = (err) => err?.response?.data?.message || err?.message || 'Đã có lỗi xảy ra';

// Tải file qua API có kèm token (link tải yêu cầu đăng nhập + quyền)
export async function downloadFile(url, fileName) {
  try {
    const res = await api.get(url.replace(/^\/api/, ''), { responseType: 'blob' });
    const href = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = href;
    a.download = fileName || 'download';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  } catch (err) {
    const data = err.response?.data;
    if (data instanceof Blob) {
      try {
        const json = JSON.parse(await data.text());
        throw new Error(json.message);
      } catch (e) {
        if (e instanceof SyntaxError) throw new Error('Không tải được file');
        throw e;
      }
    }
    throw err;
  }
}

export default api;
