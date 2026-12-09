import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { CourseTile } from './CourseCard';
import { dueLabel } from '../utils/format';

// Nhãn trạng thái bài tập (xem assignmentState trong hooks/useMyAssignments)
export function stateLabel(a) {
  switch (a.state) {
    case 'todo': return { text: 'Cần nộp', cls: 'bg-brand-50 text-brand-700' };
    case 'overdue': return { text: 'Quá hạn, vẫn nộp được', cls: 'bg-red-50 text-red-700' };
    case 'submitted': return { text: 'Đã nộp, chờ chấm', cls: 'bg-amber-50 text-amber-800' };
    case 'graded': return { text: `Điểm ${a.mySubmission.score}/${a.maxScore}`, cls: 'bg-green-50 text-green-800' };
    case 'toGrade': {
      const n = (a.submissionCount || 0) - (a.gradedCount || 0);
      return { text: `${n} bài chờ chấm`, cls: 'bg-amber-50 text-amber-800' };
    }
    case 'upcoming': return { text: `${a.submissionCount || 0} bài đã nộp`, cls: 'bg-slate-100 text-slate-600' };
    default: return { text: 'Đã qua hạn', cls: 'bg-slate-100 text-slate-500' };
  }
}

// Một dòng bài tập: lớp, tên bài, hạn nộp và trạng thái; bấm để mở đúng chỗ xử lý
export default function AssignmentRow({ a, compact = false }) {
  const st = stateLabel(a);
  const to = a.state === 'toGrade' || a.state === 'upcoming' || a.state === 'done'
    ? `/assignments/${a._id}/grade`
    : `/courses/${a.course._id}?tab=assignments`;
  const urgent = a.state === 'overdue' || (a.state === 'todo' && new Date(a.dueDate) - Date.now() < 86400000);
  return (
    <Link to={to} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 sm:px-5">
      <CourseTile course={a.course} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-slate-900 group-hover:text-brand-700">{a.title}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
          <span className="truncate">{a.course.title}</span>
          <span className={urgent ? 'font-medium text-red-700' : ''}>{dueLabel(a.dueDate)}</span>
        </span>
        {!compact && <span className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium sm:hidden ${st.cls}`}>{st.text}</span>}
      </span>
      {!compact && <span className={`hidden shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium sm:inline ${st.cls}`}>{st.text}</span>}
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-brand-600" aria-hidden="true" />
    </Link>
  );
}
