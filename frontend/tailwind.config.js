/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cinema: {
          bg: '#060814',
          surface: '#0d1126',
          card: '#131936',
          border: '#1f294d',
          purple: '#8b5cf6',
          blue: '#3b82f6',
          cyan: '#06b6d4',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 24px rgba(139, 92, 246, 0.22)',
        blueGlow: '0 0 24px rgba(59, 130, 246, 0.22)',
      },
    },
  },
  plugins: [],
};
