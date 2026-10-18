/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        cyber: {
          950: '#06080d',
          900: '#0b0f19',
          850: '#101623',
          800: '#161e2e',
          700: '#232f46',
          600: '#344464',
          accent: '#00f0ff',
          neon: '#10b981',
          warning: '#f59e0b',
          danger: '#ef4444',
          purple: '#a855f7'
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace']
      }
    },
  },
  plugins: [],
}
