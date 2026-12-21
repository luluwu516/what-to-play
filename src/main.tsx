import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { requestPersistentStorage } from "./lib/storage";

// Best-effort: keep the browser from evicting the collection's IndexedDB.
void requestPersistentStorage();

// After a deploy, a tab still running the old build asks for its old /play
// chunk, which no longer exists. Reload once to pick up the new build; if that
// fails again within 10 s (e.g. truly offline), let the ErrorBoundary show.
window.addEventListener("vite:preloadError", (e) => {
  const last = Number(sessionStorage.getItem("wtp-chunk-reload") ?? 0);
  if (Date.now() - last < 10_000) return;
  sessionStorage.setItem("wtp-chunk-reload", String(Date.now()));
  e.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
