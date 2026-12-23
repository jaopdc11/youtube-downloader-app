import defaultTheme from 'tailwindcss/defaultTheme'

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Archivo Variable"', 'Archivo', ...defaultTheme.fontFamily.sans],
      },
      boxShadow: {
        painel: '0 1px 2px rgba(15,23,42,0.05), 0 24px 48px -24px rgba(30,58,138,0.25)',
      },
      keyframes: {
        percorrer: {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'translateX(300%)' },
        },
      },
      animation: {
        percorrer: 'percorrer 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
