/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#203D32',
        cream: '#F5F0E6',
        terracotta: '#D87956',
        gold: '#D8B86A',
        charcoal: '#292B27',
        sage: '#A8B6A0',
        surface: '#FCFAF5',
        muted: '#77766E',
        borderc: '#E7E1D7',
        success: '#547A56',
        warning: '#D6A34D',
        danger: '#B84C42',
      },
      fontFamily: {
        serif: ['"DM Serif Display"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        editorial: '0 20px 50px -15px rgba(32, 61, 50, 0.14)',
        card: '0 10px 30px -12px rgba(41, 43, 39, 0.10)',
      },
    },
  },
  plugins: [],
};
