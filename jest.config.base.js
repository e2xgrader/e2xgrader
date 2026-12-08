// Shared Jest config. Each package calls it with its own folder:
//   module.exports = require('../../jest.config.base')(__dirname);
const jestJupyterLab = require('@jupyterlab/testutils/lib/jest-config');

// ES-module-only dependencies that Jest must transform instead of skipping.
const esModules = [
  '@codemirror',
  '@microsoft',
  '@jupyter/react-components',
  '@jupyter/web-components',
  '@jupyter/ydoc',
  '@jupyterlab/',
  'exenv-es6',
  'lib0',
  'nanoid',
  'vscode-ws-jsonrpc',
  'y-protocols',
  'y-websocket',
  'yjs'
].join('|');

module.exports = packageDir => ({
  ...jestJupyterLab(packageDir),
  automock: false,
  // Run test files one after another. Tests that start a JupyterServer
  // (@jupyterlab/testing) break when servers run in parallel: they can end up
  // on the same port, and requests then fail with 403 (wrong token).
  maxWorkers: 1,
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/.ipynb_checkpoints/*'
  ],
  coverageReporters: ['lcov', 'text'],
  testRegex: 'src/.*/.*.spec.ts[x]?$',
  transformIgnorePatterns: [`/node_modules/(?!${esModules}).+`]
});
