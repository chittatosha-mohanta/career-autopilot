import react from "./frontend/node_modules/eslint-plugin-react/index.js";

export default [{
  files: ["frontend/**/*.{js,jsx}", "extension/*.js"],
  languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } },
    globals: { window: "readonly", document: "readonly", chrome: "readonly", fetch: "readonly" } },
  plugins: { react },
  rules: { "no-undef": "error", "no-unused-vars": "error", "react/jsx-uses-react": "error", "react/jsx-uses-vars": "error" }
}];
