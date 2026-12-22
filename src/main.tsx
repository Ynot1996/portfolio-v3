import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { NoMuseum } from "./NoMuseum.tsx";

// Note: no <StrictMode> — drei's <Html> uses imperative DOM roots that double-
// mount (and error) under StrictMode + React 19.
createRoot(document.getElementById("root")!).render(
  <NoMuseum>
    <App />
  </NoMuseum>,
);
