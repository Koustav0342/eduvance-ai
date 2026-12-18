import type { Config } from 'tailwindcss';

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      colors: {
        midnight: '#07080F',
        obsidian: '#0D101C',
        surface: '#131726',
        violetAccent: '#8B5CF6',
        cyanAccent: '#22D3EE',
      },
    },
  },
  plugins: [],
} satisfies Config;
