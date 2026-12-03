export default {
  testEnvironment: "node",
  transform: {},
  testTimeout: 30000,
  projects: [
    {
      displayName: "unit",
      testEnvironment: "node",
      transform: {},
      testMatch: ["<rootDir>/test/unit/*.test.js"],
    },
    {
      displayName: "integration",
      testEnvironment: "node",
      transform: {},
      testMatch: ["<rootDir>/test/integration/*.test.js"],
      testTimeout: 30000,
    },
  ],
  collectCoverageFrom: [
    "src/domain/*.js",
    "src/idempotency/service.js",
    "src/resilience/client.js",
  ],
  coverageDirectory: "coverage",
  coverageReporters: ["text", "lcov", "json-summary"],
  coverageThreshold: {
    global: { statements: 85, branches: 80, functions: 90, lines: 85 },
  },
};
