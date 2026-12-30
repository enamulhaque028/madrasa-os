// Colours are CSS variables in src/ui/theme.css, so light and dark share the same class names.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        page: v('page'), card: v('card'), sunk: v('sunk'), line: v('line'),
        ink: v('ink'), soft: v('soft'),
        brand: { DEFAULT: v('brand'), ink: v('brand-ink'), tint: v('brand-tint') },
        rail: { DEFAULT: v('rail'), ink: v('rail-ink') },
        gold: { DEFAULT: v('gold'), tint: v('gold-tint'), ink: v('gold-ink') },
        bad: { DEFAULT: v('bad'), tint: v('bad-tint') },
        series: { income: v('series-income'), expense: v('series-expense') },
      },
      fontFamily: {
        sans: ['"Hind Siliguri"', 'system-ui', 'sans-serif'],
        title: ['"Noto Serif Bengali"', '"Hind Siliguri"', 'serif'],
      },
      boxShadow: { card: '0 1px 2px rgb(12 40 30 / .05), 0 6px 20px -12px rgb(12 40 30 / .18)' },
    },
  },
}
