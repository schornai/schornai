// Vite resolves imported font URLs from their source files before minifying CSS.
export const viteTailwindOptions = { optimize: false };

export default {
  plugins: {
    "@tailwindcss/postcss":
      process.env.STORYBOOK === "true" ? viteTailwindOptions : {},
  },
};
