/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Civic fintech palette: deep navy primary, saffron accent, warm neutrals.
        navy: {
          50: '#f2f5fb',
          100: '#e2e9f5',
          200: '#c3d1ea',
          300: '#95afd8',
          400: '#5f85c0',
          500: '#3b63a6',
          600: '#2a4c8c',
          700: '#213d73',
          800: '#1a305a',
          900: '#12213f',
          950: '#0a1428',
        },
        saffron: {
          50: '#fff7ed',
          100: '#ffedd2',
          200: '#fdd6a3',
          300: '#fbb96a',
          400: '#f7953a',
          500: '#ee7a1c',
          600: '#d96110',
          700: '#b34a10',
          800: '#8f3b14',
          900: '#743213',
        },
        ink: {
          50: '#f7f8fa',
          100: '#eef1f5',
          200: '#dfe4eb',
          300: '#c5cdd8',
          400: '#98a3b3',
          500: '#6b7788',
          600: '#4d586a',
          700: '#374253',
          800: '#242d3b',
          900: '#161d28',
        },
        success: { 50: '#ecf8f0', 100: '#d3efdc', 500: '#1f8a4c', 600: '#18713e', 700: '#135a32' },
        warning: { 50: '#fff8e6', 100: '#feeec2', 500: '#d4900a', 600: '#b07607', 700: '#8a5c06' },
        danger: { 50: '#fdf0ef', 100: '#fadcd9', 500: '#c8372d', 600: '#a92d25', 700: '#86241e' },
      },
      fontFamily: {
        sans: ['"Inter Variable"', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
        display: ['"Source Serif 4 Variable"', '"Noto Sans Devanagari"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(18, 33, 63, 0.05), 0 1px 1px rgba(18, 33, 63, 0.03)',
        raised: '0 6px 16px -6px rgba(18, 33, 63, 0.18), 0 2px 4px rgba(18, 33, 63, 0.06)',
        pop: '0 20px 40px -12px rgba(18, 33, 63, 0.28)',
      },
      borderRadius: {
        DEFAULT: '6px',
        md: '6px',
        lg: '8px',
        xl: '12px',
        '2xl': '16px',
      },
      maxWidth: {
        '8xl': '88rem',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.55' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.35s ease-out both',
        'pulse-soft': 'pulse-soft 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
