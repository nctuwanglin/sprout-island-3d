import { defineConfig } from "vitest/config";

// 單元測試用 .unit.ts，瀏覽器測試用 .e2e.ts
export default defineConfig({ test: { include: ["tests/unit/**/*.unit.ts"], environment: "node" } });
