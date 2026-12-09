import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { BookOpenCheck, ClipboardCheck, ClipboardList, LibraryBig } from 'lucide-react';
import useMyAssignments from '../hooks/useMyAssignments';
import AssignmentRow from '../components/AssignmentRow';
import {
  Empty, ErrorState, PageHeader, Segmented, SkeletonRows,
} from '../components/ui';

const VIEWS = {
  student: [
    { value: 'todo', label: 'Cần làm', states: ['overdue', 'todo'] },
    { value: 'done', label: 'Đã nộp', states: ['submitted', 'graded'] },
    { value: 'all', label: 'Tất cả' },
  ],
  teacher: [
    { value: 'grade', label: 'Cần chấm', states: ['toGrade'] },
    { value: 'upcoming', label: 'Chưa đến hạn', states: ['upcoming'] },
    { value: 'past', label: 'Đã qua hạn', states: ['done'] },
    { value: 'all', label: 'Tất cả' },
  ],
};

// Chia nhóm để người xem biết việc nào gấp trước
const GROUPS = [
  { state: 'overdue', title: 'Quá hạn' },
  { state: 'todo', title: 'Sắp đến hạn' },
  { state: 'toGrade', title: 'Có bài nộp chờ chấm' },
  { state: 'upcoming', title: 'Chưa đến hạn' },
  { state: 'submitted', title: 'Đã nộp, chờ chấm' },
  { state: 'graded', title: 'Đã có điểm' },
  { state: 'done', title: 'Đã qua hạn' },
];

const EMPTY_TEXT = {
  todo: ['Không còn bài nào cần làm', 'Bạn đã nộp hết bài tập của các lớp. Bài mới sẽ hiện ở đây khi giảng viên giao.'],
  done: ['Chưa nộp bài nào', 'Bài bạn đã nộp và điểm số sẽ hiện ở đây.'],
  grade: ['Không có bài nào chờ chấm', 'Khi sinh viên nộp bài, bài cần chấm sẽ hiện ở đây.'],
  upcoming: ['Không có bài nào đang mở', 'Giao bài tập trong tab Bài tập của từng lớp.'],
  past: ['Chưa có bài nào qua hạn', 'Các bài đã qua hạn và chấm xong sẽ hiện ở đây.'],
  all: ['Chưa có bài tập nào', 'Bài tập của các lớp sẽ hiện ở đây.'],
};

export default function Assignments() {
  const role = useSelector((s) => s.auth.user.role);
  const {
    items, courses, error, loading, reload, isTeacher,
  } = useMyAssignments(role);
  const views = VIEWS[isTeacher ? 'teacher' : 'student'];
  const [picked, setView] = useState(null);
  // Mặc định là việc cần làm trước nhất của từng vai trò
  const current = views.find((v) => v.value === picked) || views[0];
  const view = current.value;
  const [courseId, setCourseId] = useState('');

  const counts = useMemo(() => {
    const c = {};
    (items || []).forEach((a) => { c[a.state] = (c[a.state] || 0) + 1; });
    return c;
  }, [items]);

  const visible = (items || []).filter((a) => (!current.states || current.states.includes(a.state))
    && (!courseId || a.course._id === courseId));
  const groups = GROUPS
    .map((g) => ({
      ...g,
      // Bài đã nộp / đã qua hạn: mới nhất lên trước
      items: visible.filter((a) => a.state === g.state)
        .sort((x, y) => (['graded', 'submitted', 'done'].includes(g.state) ? -1 : 1) * (new Date(x.dueDate) - new Date(y.dueDate))),
    }))
    .filter((g) => g.items.length);

  const options = views.map((v) => ({
    ...v,
    count: v.states && v.value !== 'done' && v.value !== 'past' ? v.states.reduce((n, s) => n + (counts[s] || 0), 0) : 0,
  }));
  const [emptyTitle, emptyBody] = EMPTY_TEXT[view];

  return (
    <div>
      <PageHeader
        title="Bài tập"
        subtitle={isTeacher
          ? 'Bài tập của các lớp bạn dạy. Bấm vào một bài để xem bài nộp và chấm điểm.'
          : 'Bài tập của các lớp bạn đang học. Bấm vào một bài để mở và nộp bài.'}
      >
        {!isTeacher && (
          <Link to="/grades" className="btn-outline"><BookOpenCheck className="h-4 w-4" /> Bảng điểm</Link>
        )}
      </PageHeader>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <Segmented label="Lọc bài tập" options={options} value={view} onChange={setView} />
        </div>
        {courses.length > 1 && (
          <select className="input w-full sm:w-64" value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="Lọc theo lớp">
            <option value="">Tất cả lớp</option>
            {courses.map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
          </select>
        )}
      </div>

      {error ? (
        <ErrorState message={`Không tải được bài tập: ${error}`} onRetry={reload} />
      ) : loading ? (
        <div className="card"><SkeletonRows rows={4} label="Đang tải bài tập" /></div>
      ) : !courses.length ? (
        <Empty
          icon={LibraryBig}
          title={isTeacher ? 'Bạn chưa có lớp nào' : 'Bạn chưa vào lớp nào'}
          action={<Link to="/my-courses" className="btn-primary">{isTeacher ? 'Tạo lớp học' : 'Tham gia lớp học'}</Link>}
        >
          {isTeacher ? 'Tạo lớp và giao bài, bài tập sẽ hiện ở đây.' : 'Tham gia lớp bằng mã giảng viên gửi, bài tập của lớp sẽ hiện ở đây.'}
        </Empty>
      ) : !groups.length ? (
        <Empty icon={view === 'todo' || view === 'grade' ? ClipboardCheck : ClipboardList} title={emptyTitle}>{emptyBody}</Empty>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.state} aria-label={g.title}>
              <h2 className={`mb-2 flex items-center gap-2 px-1 text-sm font-semibold ${g.state === 'overdue' ? 'text-red-700' : 'text-slate-500'}`}>
                {g.title}
                <span className="font-normal">({g.items.length})</span>
              </h2>
              <div className="card divide-y divide-line overflow-hidden">
                {g.items.map((a) => <AssignmentRow key={a._id} a={a} />)}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
