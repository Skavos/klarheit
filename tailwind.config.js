/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  // Hover nur bei echter Maus — verhindert „klebende“ Hervorhebung nach dem Antippen auf dem Handy
  future: { hoverOnlyWhenSupported: true },
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      // Ränder wachsen nicht mit der Schrift: Bei 200 % bliebe sonst kaum Platz für den Text
      padding: { 4: '16px', 5: '20px', 8: '32px' },
      margin: { 4: '16px' },
      borderRadius: { lg: '12px', '2xl': '18px' },
      fontFamily: {
        sans: ['"Instrument Sans Variable"', 'system-ui', 'Roboto', '"Segoe UI"', 'sans-serif']
      },
      colors: {
        surface: 'var(--bg-surface)',
        page: 'var(--bg-page)',
        elevated: 'var(--bg-surface-elevated)',
        subtle: 'var(--border-subtle)',
        strong: 'rgb(var(--border-strong-rgb) / <alpha-value>)',
        primary: 'var(--text-primary)',
        secondary: 'var(--text-secondary)',
        muted: 'var(--text-muted)',
        accent: 'var(--accent-text)',
        due: 'var(--due)',
        focus: {
          DEFAULT: 'rgb(var(--accent-fill-rgb) / <alpha-value>)',
          soft: 'var(--accent-soft)'
        },
        warning: {
          DEFAULT: 'var(--warning)',
          soft: 'var(--warning-soft)'
        },
        danger: {
          DEFAULT: 'rgb(var(--danger-rgb) / <alpha-value>)',
          soft: 'var(--danger-soft)',
          fill: 'var(--danger-fill)'
        },
        'on-accent': 'var(--text-on-accent)'
      }
    }
  },
  plugins: []
};
