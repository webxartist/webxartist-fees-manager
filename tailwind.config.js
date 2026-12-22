/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { navy: '#06183a', brandblue: '#0b3d91', gold: '#f5a400' },
      fontFamily: { sans: ['Segoe UI', 'system-ui', 'Arial', 'sans-serif'] },
    },
  },
  plugins: [],
};
