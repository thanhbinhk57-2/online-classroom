import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="card mx-auto my-16 max-w-md p-8 text-center">
      <p className="text-4xl font-bold text-brand-600">404</p>
      <p className="mt-2 text-slate-600">Không tìm thấy trang.</p>
      <Link to="/home" className="btn-primary mt-4">Về trang chủ</Link>
    </div>
  );
}
