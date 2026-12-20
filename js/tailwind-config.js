tailwind.config = {
  theme: {
    extend: {
      colors: {
        warm: {
          50: '#faf8f5',
          100: '#f5f0eb',
          200: '#e7e2dc',
          300: '#d4cfc8',
          400: '#9c948c',
          500: '#6b6560',
          600: '#4a4540',
          700: '#2d2a26',
          800: '#1a1816',
          900: '#0f0e0d',
        },
        accent: {
          DEFAULT: '#c27b53',
          50: '#f5ebe4',
          100: '#ebd5c4',
          200: '#d4a98c',
          300: '#c27b53',
          400: '#a96a46',
          500: '#8a5639',
          600: '#6b432d',
        },
        sage: {
          DEFAULT: '#5a7c5a',
          50: '#eef3ee',
          100: '#d4e0d4',
          500: '#5a7c5a',
        },
        brick: {
          DEFAULT: '#b85c5c',
          50: '#f5e4e4',
          100: '#e8c4c4',
          500: '#b85c5c',
        }
      },
      fontFamily: {
        heading: ['"Inter"', '"Sarabun"', 'system-ui', 'sans-serif'],
        body: ['"Inter"', '"Sarabun"', 'system-ui', 'sans-serif'],
      }
    }
  }
}
