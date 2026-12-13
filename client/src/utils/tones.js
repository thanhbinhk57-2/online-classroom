// Mỗi khu vực của ứng dụng có một màu riêng, giống hộp bút màu:
// thanh bên, tiêu đề khối trên trang chủ và thanh tab điện thoại dùng chung bảng này.
// Viết đủ tên lớp Tailwind (không ghép chuỗi) để Tailwind giữ lại khi build.
export const TONES = {
  blue: {
    chip: 'bg-brand-50 text-brand-600',
    solid: 'bg-brand-600 text-white',
    row: 'bg-brand-50 text-brand-800',
    bar: 'bg-brand-600',
  },
  teal: {
    chip: 'bg-teal-50 text-teal-600',
    solid: 'bg-teal-600 text-white',
    row: 'bg-teal-50 text-teal-800',
    bar: 'bg-teal-600',
  },
  violet: {
    chip: 'bg-violet-50 text-violet-600',
    solid: 'bg-violet-600 text-white',
    row: 'bg-violet-50 text-violet-800',
    bar: 'bg-violet-600',
  },
  amber: {
    chip: 'bg-amber-50 text-amber-700',
    solid: 'bg-amber-600 text-white',
    row: 'bg-amber-50 text-amber-900',
    bar: 'bg-amber-600',
  },
  sky: {
    chip: 'bg-sky-50 text-sky-600',
    solid: 'bg-sky-600 text-white',
    row: 'bg-sky-50 text-sky-800',
    bar: 'bg-sky-600',
  },
  rose: {
    chip: 'bg-rose-50 text-rose-600',
    solid: 'bg-rose-600 text-white',
    row: 'bg-rose-50 text-rose-800',
    bar: 'bg-rose-600',
  },
  green: {
    chip: 'bg-green-50 text-green-600',
    solid: 'bg-green-600 text-white',
    row: 'bg-green-50 text-green-800',
    bar: 'bg-green-600',
  },
  indigo: {
    chip: 'bg-indigo-50 text-indigo-600',
    solid: 'bg-indigo-600 text-white',
    row: 'bg-indigo-50 text-indigo-800',
    bar: 'bg-indigo-600',
  },
  orange: {
    chip: 'bg-orange-50 text-orange-600',
    solid: 'bg-orange-600 text-white',
    row: 'bg-orange-50 text-orange-800',
    bar: 'bg-orange-600',
  },
};

export const tone = (name) => TONES[name] || TONES.blue;
