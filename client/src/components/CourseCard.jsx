import { Link } from 'react-router-dom';
import { ProgressBar } from './ui';

export default function CourseCard({ course, showProgress = false }) {
  return (
    <Link
      to={`/courses/${course._id}`}
      className="card flex flex-col gap-1 p-4 transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex flex-wrap gap-1">
        <span className="badge">{course.category?.name || 'Chưa phân loại'}</span>
        {!course.isOpen && <span className="badge bg-slate-100 text-slate-600">Đã đóng ghi danh</span>}
        {course.enrolled && !showProgress && <span className="badge bg-green-50 text-green-700">Đã ghi danh</span>}
      </div>
      <h3 className="mt-1 font-semibold text-slate-800">{course.title}</h3>
      <p className="line-clamp-2 text-sm text-slate-500">{course.description || 'Chưa có mô tả'}</p>
      <p className="mt-1 text-xs text-slate-400">
        GV: {course.teacher?.name || '—'}
        {course.code && <> · Mã lớp <span className="font-mono font-semibold tracking-wider text-indigo-600">{course.code}</span></>}
      </p>
      {showProgress && (
        <div className="mt-2">
          <ProgressBar value={course.progress || 0} />
        </div>
      )}
    </Link>
  );
}
