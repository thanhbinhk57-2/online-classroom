import { Link } from 'react-router-dom';
import { KeyRound, UserRound } from 'lucide-react';
import { ProgressBar } from './ui';

// Màu bìa vở của từng lớp: đều đủ tương phản với chữ trắng; mỗi lớp cố định một màu theo id
const TILE_COLORS = ['#2451C8', '#0F766E', '#7C3AED', '#BE185D', '#B45309', '#15803D', '#0E7490', '#4338CA'];

export const courseColor = (key = '') => TILE_COLORS[[...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0) % TILE_COLORS.length];

export const courseInitials = (title = '') => title
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map((w) => w[0])
  .join('')
  .toUpperCase() || '?';

export function CourseTile({ course, size = 'md' }) {
  const cls = {
    sm: 'h-9 w-9 rounded-lg text-xs',
    md: 'h-11 w-11 rounded-xl text-sm',
    lg: 'h-16 w-16 rounded-2xl text-xl',
  }[size];
  return (
    <span
      className={`notebook flex shrink-0 items-center justify-center font-bold tracking-wide text-white ${cls}`}
      style={{ backgroundColor: courseColor(course._id) }}
      aria-hidden="true"
    >
      {courseInitials(course.title)}
    </span>
  );
}

// Thẻ lớp học như một cuốn vở: bìa màu kẻ ô ly, nhãn tên lớp, phần ruột là thông tin
export default function CourseCard({ course, showProgress = false }) {
  const color = courseColor(course._id);
  return (
    <Link
      to={`/courses/${course._id}`}
      className="card group flex flex-col overflow-hidden transition-shadow hover:shadow-lift focus-visible:shadow-lift"
    >
      <div className="notebook relative h-[5.5rem] px-4 pt-3.5 text-white" style={{ backgroundColor: color }}>
        <p className="truncate text-xs font-medium text-white/85">{course.category?.name || 'Chưa phân loại'}</p>
        {/* Nhãn vở: ô trắng dán trên bìa */}
        <span className="absolute -bottom-5 left-4 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-sm font-bold shadow-sm ring-1 ring-black/5" style={{ color }} aria-hidden="true">
          {courseInitials(course.title)}
        </span>
      </div>
      <div className="flex flex-1 flex-col px-4 pb-4 pt-7">
        <h3 className="line-clamp-2 text-[1.0625rem] font-semibold leading-snug text-slate-900 group-hover:text-brand-700">{course.title}</h3>
        <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-slate-500">
          <UserRound className="h-3.5 w-3.5 shrink-0" />
          {course.teacher?.name || 'Chưa có giảng viên'}
        </p>
        <p className="mt-3 line-clamp-2 min-h-[2.8rem] text-sm text-slate-600">{course.description || 'Chưa có mô tả.'}</p>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
          {!course.isOpen && <span className="badge bg-amber-50 text-amber-800">Đã đóng ghi danh</span>}
          {course.enrolled && !showProgress && <span className="badge">Đã ghi danh</span>}
          {course.code && (
            <span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-500" title="Mã lớp">
              <KeyRound className="h-3.5 w-3.5" />
              <span className="font-semibold tracking-wider text-slate-700">{course.code}</span>
            </span>
          )}
        </div>
        {showProgress && (
          <div className="mt-3 border-t border-line pt-3">
            <ProgressBar value={course.progress || 0} />
          </div>
        )}
      </div>
    </Link>
  );
}
