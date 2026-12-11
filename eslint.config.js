import js from '@eslint/js'
import globals from 'globals'
import reactPlugin from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  // Global ignores first
  {
    ignores: [
      'dist',
      'server/dist',
      'server/src/generated',
      'server/scripts/generated',
      'desktop/build',
      'desktop/dist',
      'scripts/demo-video/out',
    ],
  },

  // Base JS config
  js.configs.recommended,

  // Base TS configs (includes parser, plugin, and recommended rules)
  // This applies the @typescript-eslint plugin and its rules globally initially
  ...tseslint.configs.recommended,

  {
    files: ['desktop/scripts/**/*.{mjs,cjs}'],
    languageOptions: {
      globals: { ...globals.node },
    },
  },

  {
    files: ['desktop/scripts/**/*.cjs'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },

  {
    files: ['scripts/demo-video/**/*.mjs'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
  },

  // Configuration specific to TS/TSX files for React and custom rules
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      // Inherits parser from tseslint.configs.recommended
      globals: {
        ...globals.browser,
      },
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      // Explicitly list all plugins active for this block
      '@typescript-eslint': tseslint.plugin, // Keep explicit for clarity
      react: reactPlugin,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      // Start with React recommended rules
      ...reactPlugin.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,

      // Add custom/override rules
      'react/react-in-jsx-scope': 'off',
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      'react/function-component-definition': [
        'error',
        {
          namedComponents: 'arrow-function',
          unnamedComponents: 'arrow-function',
        },
      ],
      // Use no-restricted-types instead of the deprecated ban-types
      '@typescript-eslint/no-restricted-types': [
        'error',
        {
          types: {
            'React.FC': 'Use arrow function components instead.',
            'React.FunctionComponent': 'Use arrow function components instead.',
            // You can add other types to restrict here if needed
          },
        },
      ],
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'react-hooks/set-state-in-effect': 'warn',

      // Disable any inherited TS rules that conflict if necessary
      // Example: '@typescript-eslint/no-explicit-any': 'off',
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
  },

  {
    files: ['src/**/*.tsx'],
    ignores: ['src/domains/core/**', '**/*.test.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "JSXExpressionContainer MemberExpression[property.name='message'][object.name=/^(e|err|error|reason)$|Error$/]",
          message: 'Show errors with ErrorAlert or toUserMessage, not error.message.',
        },
        {
          selector:
            "JSXExpressionContainer MemberExpression[property.name='message'][object.property.name=/^error$|Error$/]",
          message: 'Show errors with ErrorAlert, SourceErrorAlert or sourceErrorMessage.',
        },
      ],
    },
  }
)
