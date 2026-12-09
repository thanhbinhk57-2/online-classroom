/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      // Chữ lớn hơn mặc định một bậc để mọi lứa tuổi đọc dễ: sm = 15px, xs = 13px
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.15rem' }],
        sm: ['0.9375rem', { lineHeight: '1.4rem' }],
      },
      colors: {
        // Xanh mực bút bi: màu chủ đạo của nút, liên kết, mục đang chọn
        brand: {
          50: '#EEF3FF',
          100: '#DCE6FE',
          200: '#BCCEFC',
          300: '#8EAEF8',
          400: '#5B87F0',
          500: '#3566E2',
          600: '#2451C8',
          700: '#1F42A3',
          800: '#1E3A84',
          900: '#1D3369',
          950: '#142042',
        },
        // Xanh than của bìa vở (khung đăng nhập) và vàng bút dạ quang cho điểm nhấn
        board: { DEFAULT: '#16244A', light: '#22336A' },
        chalk: { DEFAULT: '#FFD45C', soft: '#FFF3C4' },
        // Nền giấy
        canvas: '#F5F7FB',
        line: '#E4E9F2',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem',
      },
      boxShadow: {
        pop: '0 16px 40px -12px rgb(22 36 74 / 0.25), 0 2px 6px rgb(22 36 74 / 0.06)',
        lift: '0 6px 20px -10px rgb(22 36 74 / 0.22)',
      },
      keyframes: {
        'page-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'none' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'page-in': 'page-in 0.22s ease-out',
      },
    },
  },
  plugins: [],
};
