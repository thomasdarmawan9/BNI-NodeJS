import { defineRailway, project, service, github, preserve } from "railway/iac";

// Named partial: hanya memiliki service ini, tidak menghapus resource project lain.
export const partial = "bni-nodejs-api";
export default defineRailway(() => {
  const api = service("bni-nodejs-api", {
    source: github("thomasdarmawan9/BNI-NodeJS", {
      branch: "main",
      rootDirectory: "/sesi-36",
    }),
    build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    start: "node src/server.js",
    healthcheck: "/health",
    healthcheckTimeout: 120,
    replicas: 1,
    env: {
      NODE_ENV: "production",
      APP_MODE: "oracle",
      HOST: "0.0.0.0",
      DB_USER: preserve(),
      DB_PASSWORD: preserve(),
      DB_CONNECT_STRING: preserve(),
      JWT_SECRET: preserve(),
      CORS_ORIGINS: preserve(),
      RAILWAY_DEPLOYMENT_DRAINING_SECONDS: "15",
    },
  });
  return project("BNI-NodeJS", { resources: [api] });
});
