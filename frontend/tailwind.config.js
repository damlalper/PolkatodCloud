/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        polkadot: {
          pink: '#E6007A',
          purple: '#552BBF',
          dark: '#1E1E1E',
        },
      },
    },
  },
  plugins: [],
}
