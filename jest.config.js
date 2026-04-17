const { createDefaultPreset } = require("ts-jest");

const tsJestTransformCfg = createDefaultPreset({
  tsconfig: "backend/tsconfig.json",
}).transform;

/** @type {import("jest").Config} **/
module.exports = {
  testEnvironment: "node",
  transform: {
    ...tsJestTransformCfg,
  },
  collectCoverageFrom: [
    "backend/src/**/*.ts",
    "!backend/src/index.ts",
    "!backend/src/routes/**/*.ts",
    "!backend/src/presentation/**/*.ts",
    "!backend/src/application/services/fileUploadService.ts",
  ],
  coverageThreshold: {
    global: {
      lines: 80,
      functions: 80,
      branches: 80,
      statements: 80,
    },
  },
};