import { Link } from 'react-router-dom';
import { ProgressBar } from './ui';

// Màu ô biểu tượng lớp: trầm, hợp với xanh bảng phấn; mỗi lớp cố định một màu theo id
const TILE_COLORS = ['#1A6B53', '#2F5D8A', '#A46A16', '#93452F', '#55547F', '#2E7180', '#6B6B2A'];

export const courseColor = (key = '') => TILE_COLORS[[...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0) % TILE_COLORS.length];

export const courseInitials = (title = '') => title
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map((w) => w[0])
  .join('')
  .toUpperCase() || '?';

export function CourseTile({ course, size = 'md' }) {
  const cls = size === 'lg' ? 'h-14 w-14 rounded-2xl text-lg' : 'h-11 w-11 rounded-xl text-sm';
  return (
    <span
      className={`flex shrink-0 items-center justify-center font-bold tracking-wide text-white ${cls}`}
      style={{ backgroundColor: courseColor(course._id) }}
      aria-hidden="true"
    >
      {courseInitials(course.title)}
    </span>
  );
}

export default function CourseCard({ course, showProgress = false }) {
  return (
    <Link
      to={`/courses/${course._id}`}
      className="card group flex flex-col p-4 transition-colors hover:border-brand-300 hover:bg-white"
    >
      <div className="flex items-start gap-3">
        <CourseTile course={course} />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-semibold leading-snug text-slate-900 group-hover:text-brand-700">{course.title}</h3>
          <p className="mt-0.5 truncate text-xs text-slate-500">{course.teacher?.name || 'Chưa có giảng viên'}</p>
        </div>
      </div>
      <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm text-slate-600">{course.description || 'Chưa có mô tả.'}</p>
      <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
        <span className="badge bg-slate-100 text-slate-600">{course.category?.name || 'Chưa phân loại'}</span>
        {!course.isOpen && <span className="badge bg-amber-50 text-amber-700">Đã đóng ghi danh</span>}
        {course.enrolled && !showProgress && <span className="badge">Đã ghi danh</span>}
        {course.code && (
          <span className="ml-auto text-xs text-slate-400" title="Mã lớp">
            Mã <span className="font-semibold tracking-wider text-slate-700">{course.code}</span>
          </span>
        )}
      </div>
      {showProgress && (
        <div className="mt-3">
          <ProgressBar value={course.progress || 0} />
        </div>
      )}
    </Link>
  );
}
