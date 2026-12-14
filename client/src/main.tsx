import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

async function boot() {
  // Dev-only link-preview canvases — stripped from production builds
  if (import.meta.env.DEV) {
    const asset = new URLSearchParams(window.location.search).get("asset");
    if (asset === "banner" || asset === "icon") {
      await document.fonts.ready;
      const { renderLinkPreviewAsset } = await import(
        "./dev/LinkPreviewAssets.tsx"
      );
      renderLinkPreviewAsset(asset);
      return;
    }
  }

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void boot();
