const {
  viteTailwindOptions,
} = require("@schornio/aibox-package-ui/postcss.config");

module.exports = {
  plugins: {
    "@tailwindcss/postcss": viteTailwindOptions,
  },
};
