/** @type {import('tailwindcss').Config} */
const color = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./popup.html', './options.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      ...Object.fromEntries(['paper', 'card', 'line', 'ink', 'muted', 'brand', 'on-brand', 'safe', 'caution', 'danger'].map((n) => [n, color(n)])),
    },
    fontFamily: {
      sans: ['system-ui', '"Segoe UI"', '"Nirmala UI"', 'sans-serif'],
      mono: ['ui-monospace', 'Consolas', 'monospace'],
    },
    extend: {},
  },
  plugins: [],
};
