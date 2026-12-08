import { Link } from 'react-router-dom';
import {
  CalendarDays, ClipboardCheck, GraduationCap, MessagesSquare, Video,
} from 'lucide-react';

const FEATURES = [
  [MessagesSquare, 'Kênh thảo luận riêng cho từng lớp'],
  [ClipboardCheck, 'Giao bài, nộp bài và chấm điểm trực tuyến'],
  [Video, 'Chat và gọi video với giảng viên, bạn học'],
  [CalendarDays, 'Lịch họp và hạn nộp bài ở một chỗ'],
];

// Khung trang đăng nhập / đăng ký: bảng đen bên trái, biểu mẫu bên phải
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-board p-10 text-white lg:flex xl:p-14">
        <Link to="/" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-chalk text-board">
            <GraduationCap className="h-6 w-6" />
          </span>
          <span className="text-lg font-bold tracking-tight">Online Classroom</span>
        </Link>

        <div className="max-w-md">
          <h2 className="text-[2.6rem] font-bold leading-[1.1] tracking-tight">
            Cả lớp học,
            <br />
            gói gọn trong một tab.
          </h2>
          <ul className="mt-8 space-y-4">
            {FEATURES.map(([Icon, text]) => (
              <li key={text} className="flex items-center gap-3 text-white/80">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.07] text-chalk">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-white/45">Đồ án MERN · Học bổ sung</p>
        {/* Gờ để phấn ở chân bảng */}
        <span className="absolute inset-x-0 bottom-0 h-2.5 bg-board-light" aria-hidden="true" />
      </aside>

      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-board text-chalk">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="font-bold tracking-tight text-slate-900">Online Classroom</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>}
        </div>
      </section>
    </div>
  );
}
