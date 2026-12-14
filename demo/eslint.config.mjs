import js from "@eslint/js";

export default [
  { ignores: ["dist/", "node_modules/"] },
  js.configs.recommended,
  {
    files: ["src/**/*.js"],
    languageOptions: { globals: { document: "readonly", fetch: "readonly" } },
  },
  {
    files: ["scripts/**/*.mjs", "test/**/*.js"],
    languageOptions: { globals: { console: "readonly", process: "readonly" } },
  },
];
