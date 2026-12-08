/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        // Xanh bảng phấn: màu chủ đạo của nút, liên kết, tab đang chọn
        brand: {
          50: '#EDF7F2',
          100: '#D3ECE0',
          200: '#A8D7C2',
          300: '#73BC9E',
          400: '#3F9C7B',
          500: '#228163',
          600: '#1A6B53',
          700: '#155745',
          800: '#124638',
          900: '#0F3A2F',
          950: '#09231C',
        },
        // Nền thanh điều hướng (mặt bảng) và vàng phấn cho điểm nhấn
        board: { DEFAULT: '#16302A', light: '#1F3F37' },
        chalk: { DEFAULT: '#F2C14E', soft: '#FBF0CF' },
        canvas: '#F3F5F4',
      },
      boxShadow: {
        pop: '0 12px 32px -8px rgb(16 40 33 / 0.22), 0 2px 6px rgb(16 40 33 / 0.08)',
      },
    },
  },
  plugins: [],
};
