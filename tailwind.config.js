/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        wonderchef: {
          50: '#fff1f2',
          100: '#ffe4e6',
          200: '#fecdd3',
          300: '#fda4af',
          400: '#fb7185',
          500: '#e11d48', // Primary Wonderchef red
          600: '#be123c',
          700: '#9f1239',
          800: '#881337',
          900: '#4c0519',
        }
      }
    },
  },
  plugins: [],
}
