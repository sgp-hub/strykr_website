/** Tailwind build for the Connect page only.
 *  Replaces the runtime CDN so the page ships a small static stylesheet.
 *  Build: npm run build:connect  (or npx tailwindcss -c tailwind.connect.config.js)
 */
export default {
  content: ['./public/connect.html', './public/scan.html', './public/qr.html'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        cyber: {
          50: '#f0f9ff',
          400: '#38bdf8',
          500: '#06b6d4',
          accent: '#8b5cf6',
          orange: '#f97316'
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif']
      }
    }
  }
};
