/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif'
        ],
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace'
        ]
      },
      colors: {
        paper: {
          DEFAULT: '#F7F6F2',
          surface: '#FFFFFF',
          subtle: '#EFECE5',
          border: '#E4E0D8'
        },
        ink: {
          DEFAULT: '#1A1918',
          secondary: '#69655E',
          muted: '#99948B'
        },
        obsidian: {
          DEFAULT: '#121211',
          surface: '#1A1A18',
          subtle: '#232320',
          border: '#2B2A27'
        },
        chalk: {
          DEFAULT: '#ECEAE4',
          secondary: '#96928A',
          muted: '#66635C'
        },
        accent: {
          DEFAULT: '#B84A2C',
          dark: '#D86A4B'
        }
      }
    }
  },
  plugins: []
};
