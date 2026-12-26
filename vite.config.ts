import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "./",
  build: { target: "es2022", chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      workbox: { globPatterns: ["**/*.{html,js,css,woff2,mp3,png,svg,webmanifest}"], cleanupOutdatedCaches: true },
      manifest: {
        name: "小芽探險島 3D", short_name: "小芽島3D", lang: "zh-Hant", display: "standalone", orientation: "any",
        theme_color: "#7fd0ee", background_color: "#7fd0ee", start_url: "./",
        icons: [192, 512].map((s) => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png", purpose: "any maskable" })),
      },
    }),
  ],
});
