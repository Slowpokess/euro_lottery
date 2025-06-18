module.exports = {
  env: {
    browser: true,
    es2021: true,
    jest: true,
    node: true, // Добавляем node окружение для распознавания process
  },
  globals: {
    process: 'readonly', // Явно указываем, что process - глобальная переменная только для чтения
  },
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
    'plugin:jsx-a11y/recommended',
  ],
  parserOptions: {
    ecmaFeatures: {
      jsx: true,
    },
    ecmaVersion: 12,
    sourceType: 'module',
  },
  plugins: ['react', 'jsx-a11y'],
  rules: {
    // React rules
    'react/react-in-jsx-scope': 'off',
    'react/prop-types': 'off',
    'react/jsx-no-duplicate-props': 'error',
    'react/jsx-no-undef': 'warn',
    'react/jsx-uses-react': 'error',
    'react/jsx-uses-vars': 'error',
    'react/no-deprecated': 'warn',
    'react/jsx-key': 'error',
    'react/no-unescaped-entities': 'warn',
    'react/no-unknown-property': 'warn',
    
    // Import/Export rules
    'no-duplicate-imports': 'error',
    
    // General JavaScript rules
    'no-unused-vars': ['warn', { 
      'vars': 'all', 
      'args': 'after-used', 
      'ignoreRestSiblings': false 
    }],
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    'no-debugger': 'error',
    'no-alert': 'warn',
    'prefer-const': 'error',
    'no-var': 'error',
    
    // Code quality rules
    'eqeqeq': ['error', 'always'],
    'no-eval': 'error',
    'no-self-compare': 'error',
    'no-unused-expressions': 'warn',
    'no-useless-concat': 'error',
    'no-useless-return': 'warn',
    
    // Style rules
    'jsx-quotes': ['error', 'prefer-double'],
    'quotes': ['error', 'single', { 'avoidEscape': true }],
    'semi': ['error', 'always'],
    'comma-dangle': ['error', 'never'],
    
    // Accessibility rules
    'jsx-a11y/anchor-is-valid': 'warn',
    'jsx-a11y/alt-text': 'warn',
    'jsx-a11y/click-events-have-key-events': 'warn',
    'jsx-a11y/no-static-element-interactions': 'warn',
    'jsx-a11y/mouse-events-have-key-events': 'warn',
    
    // Additional rules
    'no-undef': 'warn',
    'no-case-declarations': 'warn'
  },
  settings: {
    react: {
      version: 'detect',
    },
  },
  ignorePatterns: [
    'build/**/*',
    'node_modules/**/*',
    'public/**/*',
    '*.test.js',
    '*.test.jsx',
  ],
};