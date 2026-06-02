/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        bg: '#0e1014',
        surface: '#15171c',
        surfaceLow: '#191c22',
        surfaceCon: '#1e2128',
        surfaceHi: '#262a32',
        surfaceHi2: '#2f343d',
        onSurface: '#e5e6ec',
        onVar: '#a9adb8',
        onFaint: '#6c707b',
        outline: '#383c45',
        outlineDim: '#262a31',
        green: '#0E9F6E',
        greenDim: '#123a30',
        red: '#E02424',
        redDim: '#3d1a1c',
      },
      fontFamily: {
        inter: ['Inter_400Regular', 'system-ui', 'sans-serif'],
        'inter-bold': ['Inter_700Bold', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
