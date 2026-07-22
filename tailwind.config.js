/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F6F5F1',
        ink: '#141416',
        muted: '#6B6B70',
        rule: '#E5E3DD',
        pos: '#0F5C3F',
        neg: '#B03A2E',
        warn: '#B37A0F',
        info: '#1F4B7A'
      },
      fontFamily: {
        display: ['"Instrument Serif"', 'ui-serif', 'Georgia', 'serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      letterSpacing: {
        tightest: '-0.03em'
      }
    }
  },
  plugins: []
}
