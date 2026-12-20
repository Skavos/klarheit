/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  // Hover nur bei echter Maus — verhindert „klebende“ Hervorhebung nach dem Antippen auf dem Handy
  future: { hoverOnlyWhenSupported: true },
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Inter"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif'
        ],
        serif: [
          '"Newsreader"',
          'Georgia',
          'Cambria',
          '"Times New Roman"',
          'serif'
        ],
        mono: [
          '"IBM Plex Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Consolas',
          'monospace'
        ]
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        elevated: 'var(--bg-surface-elevated)',
        subtle: 'var(--border-subtle)',
        strong: 'rgb(var(--border-strong-rgb) / <alpha-value>)',
        primary: 'var(--text-primary)',
        secondary: 'var(--text-secondary)',
        muted: 'var(--text-muted)',
        accent: 'var(--accent-text)',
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
      },
      borderRadius: {
        card: 'var(--radius-card)',
        control: 'var(--radius-control)'
      }
    }
  },
  plugins: []
};
