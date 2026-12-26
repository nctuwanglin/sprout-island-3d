import { defineConfig, devices } from "@playwright/test";

const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "**/*.e2e.ts",
  timeout: 120_000,
  workers: 2,
  fullyParallel: true,
  reporter: "line",
  use: { baseURL: "http://127.0.0.1:4183", browserName: "chromium", launchOptions: { args }, trace: "retain-on-failure" },
  webServer: { command: "npm run build && npx vite preview --host 127.0.0.1 --port 4183 --strictPort", port: 4183, timeout: 120_000 },
  projects: [
    { name: "平板橫式", use: { viewport: { width: 1180, height: 820 }, hasTouch: true } },
    { name: "手機直式", use: { ...devices["Pixel 5"], browserName: "chromium", deviceScaleFactor: 1 } },
  ],
});
