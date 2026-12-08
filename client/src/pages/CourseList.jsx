import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchOpenCourses } from '../store/courseSlice';
import { fetchCategories } from '../store/categorySlice';
import CourseCard from '../components/CourseCard';
import { Alert, Empty, Loading } from '../components/ui';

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
      <h1 className="page-title mb-4">Các lớp học đang mở</h1>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <input
          className="input sm:max-w-xs"
          placeholder="Tìm theo tên, mô tả..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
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
        <Empty>Không tìm thấy lớp học phù hợp.</Empty>
      )}
    </div>
  );
}
