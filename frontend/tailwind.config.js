/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        agri: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          800: '#166534',
          900: '#14532d',
        },
        earth: {
          50: '#faf8f5',
          100: '#f4efe6',
          200: '#e8decb',
          300: '#d7c3a3',
          400: '#c2a072',
          500: '#a8814d',
          600: '#8d653a',
          700: '#724f2f',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(20, 83, 45, 0.08)',
        card: '0 2px 12px rgba(15, 23, 42, 0.06)',
      },
    },
  },
  plugins: [],
}
