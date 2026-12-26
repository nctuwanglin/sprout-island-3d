import type { App } from "../app";
import { store } from "../core/store";
export function applySafe(app: App) {
  store.save();
  app.applySettings();
}
