import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Segmented } from './ui';

// Hai chế độ của mục "Lớp học": lớp của mình và danh sách lớp đang mở để khám phá
export default function ClassesSwitch({ value }) {
  const navigate = useNavigate();
  const role = useSelector((s) => s.auth.user.role);
  if (role === 'admin') return null;
  return (
    <Segmented
      label="Chế độ xem lớp học"
      value={value}
      onChange={(v) => navigate(v === 'mine' ? '/my-courses' : '/courses')}
      options={[
        { value: 'mine', label: role === 'teacher' ? 'Lớp tôi dạy' : 'Lớp của tôi' },
        { value: 'all', label: 'Khám phá lớp' },
      ]}
    />
  );
}
