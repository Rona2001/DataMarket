import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        // `syne` repointed to Unbounded — the datrust display face — so every
        // existing font-syne heading picks up the new brand display font.
        syne: ['Unbounded', 'sans-serif'],
        unbounded: ['Unbounded', 'sans-serif'],
        dm: ['DM Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        navy: {
          950: '#14132A',
          900: '#1A1836',
          800: '#211D42',
          700: '#2A2550',
          600: '#332C5C',
        },
        accent: {
          blue: '#7F77DD',
          violet: '#5D52C9',
          amber: '#F5A623',
          sage: '#7BC79E',
        },
      },
      backgroundImage: {
        'gradient-accent': 'linear-gradient(135deg, #7F77DD 0%, #5D52C9 100%)',
        'gradient-card': 'linear-gradient(135deg, rgba(127,119,221,0.14) 0%, rgba(245,166,35,0.05) 100%)',
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
        'slide-up': 'slideUp 0.6s ease-out forwards',
        'fade-in': 'fadeIn 0.8s ease-out forwards',
        'gradient-shift': 'gradientShift 8s ease infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(79,110,247,0.3)' },
          '50%': { boxShadow: '0 0 40px rgba(79,110,247,0.6)' },
        },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(30px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        gradientShift: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
      },
    },
  },
  plugins: [],
}
export default config
