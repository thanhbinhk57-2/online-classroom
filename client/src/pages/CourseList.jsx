import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchOpenCourses } from '../store/courseSlice';
import { fetchCategories } from '../store/categorySlice';
import CourseCard from '../components/CourseCard';
import ClassesSwitch from '../components/ClassesSwitch';
import { Search, SearchX } from 'lucide-react';
import {
  Empty, ErrorState, PageHeader, SkeletonCards,
} from '../components/ui';

export default function CourseList() {
  const dispatch = useDispatch();
  const { items, loading, error } = useSelector((s) => s.courses.open);
  const categories = useSelector((s) => s.categories.items);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  // Tìm kiếm có debounce 300ms
  useEffect(() => {
    const t = setTimeout(() => dispatch(fetchOpenCourses({ search, category })), 300);
    return () => clearTimeout(t);
  }, [search, category, dispatch]);

  return (
    <div>
      <PageHeader title="Lớp học" subtitle="Các lớp đang mở ghi danh. Vào lớp để xem bài đăng, tài liệu và nộp bài tập." />
      <div className="mb-5"><ClassesSwitch value="all" /></div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative sm:max-w-xs sm:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9"
            type="search"
            aria-label="Tìm lớp học"
            placeholder="Tìm theo tên hoặc mô tả lớp"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input sm:max-w-xs" aria-label="Lọc theo danh mục" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Tất cả danh mục</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>
      </div>
      {error ? (
        <ErrorState message={`Không tải được danh sách lớp: ${error}`} onRetry={() => dispatch(fetchOpenCourses({ search, category }))} />
      ) : loading && !items.length ? (
        <SkeletonCards />
      ) : items.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <CourseCard key={c._id} course={c} />
          ))}
        </div>
      ) : (
        <Empty icon={SearchX} title="Không tìm thấy lớp phù hợp">
          {search || category ? 'Thử từ khóa khác hoặc chọn "Tất cả danh mục".' : 'Hiện chưa có lớp nào mở ghi danh.'}
        </Empty>
      )}
    </div>
  );
}
