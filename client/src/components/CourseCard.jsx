import { Link } from 'react-router-dom';
import { KeyRound, UserRound } from 'lucide-react';
import { ProgressBar } from './ui';

// Màu bìa của từng lớp: đều đủ tương phản với chữ trắng; soft là nền nhạt cùng tông
const TILE_COLORS = [
  { color: '#2451C8', soft: '#EEF3FF' },
  { color: '#0F766E', soft: '#E7F6F3' },
  { color: '#7C3AED', soft: '#F3EEFE' },
  { color: '#BE185D', soft: '#FCEEF4' },
  { color: '#B45309', soft: '#FDF3E6' },
  { color: '#15803D', soft: '#EAF7EE' },
  { color: '#0E7490', soft: '#E6F5F8' },
  { color: '#4338CA', soft: '#EEEEFC' },
];
// Họa tiết phủ lên bìa (lớp CSS trong index.css)
const PATTERNS = ['cover-bubbles', 'cover-rings', 'cover-dots', 'cover-waves', 'cover-stripes', 'cover-grid'];

// Màu giữ cách tính cũ (tổng mã ký tự) để lớp nào vẫn màu nấy; họa tiết dùng băm djb2
// để các lớp tạo liền nhau (id chỉ khác vài ký tự cuối) vẫn ra họa tiết khác nhau
const colorHash = (key = '') => [...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0);
const patternHash = (key = '') => [...String(key)].reduce((h, c) => ((h * 33) ^ c.charCodeAt(0)) >>> 0, 5381);

// Mỗi lớp cố định một màu và một họa tiết theo id
export const courseTheme = (key = '') => ({
  ...TILE_COLORS[colorHash(key) % TILE_COLORS.length],
  pattern: PATTERNS[patternHash(key) % PATTERNS.length],
});

export const courseColor = (key = '') => courseTheme(key).color;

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
      className={`flex shrink-0 items-center justify-center font-bold tracking-wide text-white ${cls}`}
      style={{ backgroundColor: courseColor(course._id) }}
      aria-hidden="true"
    >
      {courseInitials(course.title)}
    </span>
  );
}

// Thẻ lớp học như một cuốn vở: bìa màu có họa tiết riêng, nhãn tên lớp dán trên bìa, phần ruột là thông tin
export default function CourseCard({ course, showProgress = false }) {
  const { color, pattern } = courseTheme(course._id);
  return (
    <Link
      to={`/courses/${course._id}`}
      className="card group flex flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-lift focus-visible:shadow-lift"
    >
      <div className={`${pattern} relative h-28 px-4 pt-3.5 text-white`} style={{ backgroundColor: color }}>
        <span className="inline-block max-w-full truncate rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-medium text-white">
          {course.category?.name || 'Chưa phân loại'}
        </span>
        {/* Nhãn vở: ô trắng dán trên bìa */}
        <span className="absolute -bottom-6 left-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-base font-bold shadow-md ring-4 ring-white" style={{ color }} aria-hidden="true">
          {courseInitials(course.title)}
        </span>
      </div>
      <div className="flex flex-1 flex-col px-4 pb-4 pt-8">
        <h3 className="line-clamp-2 text-[1.0625rem] font-semibold leading-snug text-slate-900 group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4" style={{ textDecorationColor: color }}>{course.title}</h3>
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
            <ProgressBar value={course.progress || 0} color={color} />
          </div>
        )}
      </div>
    </Link>
  );
}
