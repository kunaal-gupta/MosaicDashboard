/** @type {import("tailwindcss").Config} */
export default {
  content: [
    './index.html',
    './index.tsx',
    './App.tsx',
    './constants.ts',
    './components/**/*.{ts,tsx}',
    './contexts/**/*.{ts,tsx}',
    './backend/shared/**/*.ts',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-body)', '"Plus Jakarta Sans"', 'sans-serif'],
        serif: ['var(--font-heading)', '"Outfit"', 'serif'], 
      },
      borderRadius: {
        'none': '0',
        'sm': 'calc(var(--radius-base) * 0.25)',
        'DEFAULT': 'calc(var(--radius-base) * 0.5)',
        'md': 'calc(var(--radius-base) * 0.75)',
        'lg': 'var(--radius-base)',
        'xl': 'calc(var(--radius-base) * 1.5)',
        '2xl': 'calc(var(--radius-base) * 2)',
        '3xl': 'calc(var(--radius-base) * 2.5)',
        'full': '9999px',
      },
      colors: {
        emerald: {
          50: 'rgb(var(--color-primary-50) / <alpha-value>)',
          100: 'rgb(var(--color-primary-100) / <alpha-value>)',
          200: 'rgb(var(--color-primary-200) / <alpha-value>)',
          300: 'rgb(var(--color-primary-300) / <alpha-value>)',
          400: 'rgb(var(--color-primary-400) / <alpha-value>)',
          500: 'rgb(var(--color-primary-500) / <alpha-value>)',
          600: 'rgb(var(--color-primary-600) / <alpha-value>)',
          700: 'rgb(var(--color-primary-700) / <alpha-value>)',
          800: 'rgb(var(--color-primary-800) / <alpha-value>)',
          900: 'rgb(var(--color-primary-900) / <alpha-value>)',
        },
        slate: {
          850: '#151e2e', 
          900: '#0f172a',
          950: '#020617',
        },
        // Generic Brand Aliases mapped to CSS Vars
        brand: {
          primary: 'var(--brand-primary)',
          secondary: 'var(--brand-secondary)',
          accent: 'var(--brand-accent)',
        }
      },
      backgroundImage: {
        'brand-gradient': 'var(--brand-gradient)',
        'brand-gradient-hover': 'var(--brand-gradient-hover)',
      },
      animation: {
        'fade-in': 'fadeIn 0.6s ease-out forwards',
        'slide-up': 'slideUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-in': 'scaleIn 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'draw': 'draw 1.5s ease-out forwards',
        'widthGrow': 'widthGrow 1s ease-out forwards',
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        draw: {
          '0%': { strokeDashoffset: '100' },
          '100%': { strokeDashoffset: '0' },
        },
        widthGrow: {
          '0%': { width: '0%' },
        }
      }
    },
  },
};
