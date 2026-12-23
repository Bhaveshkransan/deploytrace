import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const clientDirectory = fileURLToPath(new URL(".", import.meta.url));
const repositoryDirectory = resolve(clientDirectory, "..");
const apiPort = Number(process.env.E2E_API_PORT) || 4017;
const clientPort = Number(process.env.E2E_CLIENT_PORT) || 5174;
const apiUrl = `http://localhost:${apiPort}`;
const clientUrl = `http://localhost:${clientPort}`;

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.js",
  fullyParallel: false,
  reporter: "list",
  use: {
    baseURL: clientUrl,
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: `"${process.execPath}" "${resolve(repositoryDirectory, "server/src/server.js")}"`,
      url: `${apiUrl}/api/ready`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: String(apiPort),
        NODE_ENV: "test",
        MONGODB_URI: "mongodb://127.0.0.1:27017/deploytrace_e2e_test",
        JWT_SECRET: "deploytrace-e2e-only-secret-not-for-production",
        CLIENT_URL: clientUrl,
        ALLOW_PRIVATE_URLS: "false",
        ENABLE_LOCAL_DEMO: "false",
        ENABLE_MONITORING: "false",
      },
    },
    {
      command: `"${process.execPath}" "${resolve(clientDirectory, "node_modules/vite/bin/vite.js")}" --host 127.0.0.1`,
      url: clientUrl,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        VITE_API_URL: `${apiUrl}/api`,
        VITE_PORT: String(clientPort),
      },
    },
  ],
});
