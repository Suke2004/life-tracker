module.exports = {
  preset: 'jest-expo',
  testTimeout: 20000,
  testMatch: ['<rootDir>/tests/components/**/*.test.tsx'],
  moduleNameMapper: {
    '^@expo/vector-icons/Ionicons$': '<rootDir>/tests/components/mock-icon.cjs',
  },
};
