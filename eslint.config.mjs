import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "scratch/**",
  ]),
  // El prefijo `_` marca un parámetro que la firma EXIGE pero el cuerpo no usa:
  // `useActionState` siempre pasa (prev, formData) aunque la acción no los lea,
  // y los guards reciben el ctx por contrato. Sin esto ESLint los reporta como
  // olvido y el ruido tapa los avisos que sí importan.
  {
    rules: {
      // Los avisos del navegador se reemplazan por `useConfirmacion` y `MensajeAccion`.
      "no-alert": "error",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },
]);

export default eslintConfig;
