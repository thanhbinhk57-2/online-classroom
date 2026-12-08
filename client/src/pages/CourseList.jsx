import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchOpenCourses } from '../store/courseSlice';
import { fetchCategories } from '../store/categorySlice';
import CourseCard from '../components/CourseCard';
import { Search, SearchX } from 'lucide-react';
import { Alert, Empty, Loading, PageHeader } from '../components/ui';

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
      <PageHeader title="Các lớp học đang mở" subtitle="Ghi danh vào lớp để xem bài đăng, tài liệu và nộp bài tập." />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative sm:max-w-xs sm:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Tìm theo tên, mô tả..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input sm:max-w-xs" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Tất cả danh mục</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>
      </div>
      <Alert>{error}</Alert>
      {loading && !items.length ? (
        <Loading />
      ) : items.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <CourseCard key={c._id} course={c} />
          ))}
        </div>
      ) : (
        <Empty icon={SearchX}>Không tìm thấy lớp học phù hợp.</Empty>
      )}
    </div>
  );
}
