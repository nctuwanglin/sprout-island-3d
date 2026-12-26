import "./style.css";
import { App } from "./app";
import { loadFonts } from "./core/text";

const boot = document.getElementById("boot")!;
async function main() {
  await Promise.race([loadFonts(), new Promise((r) => setTimeout(r, 4000))]);
  try {
    const app = new App(document.getElementById("stage") as HTMLCanvasElement, document.getElementById("ui")!);
    app.title();
    boot.remove();
    if (location.search.includes("e2e")) (window as unknown as { __sprout: App }).__sprout = app;
  } catch (e) {
    console.error(e);
    boot.textContent = "這台裝置無法顯示 3D 畫面，請換新版的 Safari 或 Chrome 試試。";
  }
}
void main();
