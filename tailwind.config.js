/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './popup.html', './options.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        shield: {
          bg: '#0f172a',
          card: '#1e293b',
          accent: '#6366f1',
        },
      },
      fontFamily: {
        sans: ['system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
