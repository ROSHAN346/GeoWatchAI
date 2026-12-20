import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

/** @type {import("eslint").Linter.Config[]} */
const eslintConfig = [
  {
    ignores: [".next/**", "node_modules/**", "build/**", "out/**"],
  },
  ...coreWebVitals,
  ...typescript,
];

export default eslintConfig;
