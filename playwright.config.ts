import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 120000,
  expect: { timeout: 30000 },
  use: {
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 1440, height: 900 },
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
      args: ["--enable-unsafe-swiftshader", "--enable-precise-memory-info"],
    },
  },
  webServer: {
    command: "npx vite preview --host 127.0.0.1 --strictPort",
    url: "http://127.0.0.1:4173",
  },
});
