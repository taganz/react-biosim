/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    // helpers shared by the tests, not tests themselves; and the copies of the repo in the
    // worktrees of Claude Code sessions, which would run every test twice
    testPathIgnorePatterns: ['/node_modules/', '/__tests__/support/', '<rootDir>/\\.claude/'],
    modulePathIgnorePatterns: ['<rootDir>/\\.claude/'],
    moduleNameMapper: {
      '^@/(.*)$': '<rootDir>/$1', // Replace "path/to/your/src" with the actual path to your source files
    },
};