const expo = require('eslint-config-expo/flat');

module.exports = [
  { ignores: ['dist/', 'web-build/', '.expo/', 'docs/design/', '.impeccable/', 'test-results/', 'playwright-report/', 'scripts/_*'] },
  ...expo,
  {
    rules: {
      // TypeScript already checks these, and the plugin loops on a .web.ts file that takes types from its neighbor.
      'import/export': 'off',
      'import/namespace': 'off',
      'import/no-unresolved': 'off',
      'import/no-named-as-default-member': 'off',
      // These prepare code for React Compiler, which this app does not use. The wheel, dictation and scrolling
      // keep their moving values in refs on purpose, so a finger never waits for a render.
      'react-hooks/immutability': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/refs': 'off',
    },
  },
  {
    files: ['__tests__/**', '__mocks__/**', '*.config.js', 'e2e/**', 'scripts/**'],
    rules: {
      // Jest mocks stand above the imports they replace, and some modules load again inside a test.
      'import/first': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      'react-hooks/globals': 'off',
    },
  },
];
