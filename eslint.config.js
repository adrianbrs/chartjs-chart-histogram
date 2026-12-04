import eslint from '@eslint/js';
import {defineConfig, globalIgnores} from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores([
    'dist/',
    'coverage/',
    '.vitest/',
    'docs/.vitepress/cache/',
    'docs/.vitepress/dist/'
  ]),
  eslint.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname
      }
    }
  },
  {
    // Plain JavaScript (config files, image fixtures) is not part of the TypeScript project.
    files: ['**/*.js', '**/*.cjs'],
    extends: [tseslint.configs.disableTypeChecked]
  },
  {
    // These import the built package (dist/), which lint runs before. `pnpm test:types`
    // and `pnpm test:integration` type-check them against it.
    files: ['test/types/**', 'test/integration/**'],
    extends: [tseslint.configs.disableTypeChecked]
  },
  {
    // Scripts and integration packages run in Node.
    files: ['scripts/**/*.js', 'test/integration/**/*.js', 'test/integration/**/*.cjs'],
    languageOptions: {
      globals: {console: 'readonly', process: 'readonly', URL: 'readonly'}
    }
  },
  {
    files: ['**/*.cjs'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: {require: 'readonly', module: 'writable'}
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off'
    }
  },
  {
    // Warnings go through one helper, so tests can observe them.
    files: ['src/**'],
    rules: {
      'no-console': 'error'
    }
  },
  {
    // The core is pure: it must run, and be testable, without Chart.js.
    files: ['src/core/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['chart.js', 'chart.js/*'],
              message: 'src/core must not import Chart.js.'
            },
            {
              group: ['**/chart/**'],
              message: 'src/core must not import from src/chart.'
            }
          ]
        }
      ]
    }
  }
);
