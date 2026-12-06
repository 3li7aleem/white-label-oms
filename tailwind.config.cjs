/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './index.html',
    './App.tsx',
    './index.tsx',
    './constants.tsx',
    './components/**/*.{ts,tsx}',
    './screens/**/*.{ts,tsx}',
    './contexts/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#14213D',
          hover: '#1F2E4D',
          focus: '#2B3E66',
        },
        accent: {
          DEFAULT: '#F59E0B',
          hover: '#D97706',
          light: '#FEF3C7',
        },
        secondary: '#F1F5F9',
        background: '#F8FAFC',
        foreground: '#0F172A',
        card: '#FFFFFF',
        sidebar: '#FFFFFF',
        'sidebar-hover': '#F1F5F9',
        'card-foreground': '#0F172A',
        'text-primary': '#0F172A',
        'text-secondary': '#64748B',
        border: '#E2E8F0',
        input: '#F8FAFC',
        ring: '#14213D',
        dark: {
          background: '#0B132B',
          foreground: '#F8FAFC',
          card: '#111C38',
          'card-foreground': '#F8FAFC',
          'text-primary': '#F8FAFC',
          'text-secondary': '#94A3B8',
          border: '#1E293B',
          input: '#1E293B',
          ring: '#38BDF8',
          sidebar: '#0F172A',
          'sidebar-hover': '#1E293B',
        },
      },
      fontFamily: {
        sans: ['Cairo', 'IBM Plex Sans Arabic', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 6s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in-up': 'fadeInUp 0.8s ease-out forwards',
      },
      keyframes: {
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        soft: '0 2px 12px rgba(15, 23, 42, 0.04)',
        'soft-hover': '0 6px 20px rgba(15, 23, 42, 0.08)',
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 1px 2px -1px rgba(15, 23, 42, 0.05)',
      },
      spacing: {
        18: '4.5rem',
      },
      scale: {
        101: '1.01',
        102: '1.02',
        108: '1.08',
      },
      backdropBlur: {
        xs: '2px',
      },
      aspectRatio: {
        '4/3': '4 / 3',
      },
    },
  },
  plugins: [],
};
