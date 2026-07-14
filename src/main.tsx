import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { CompactToastProvider } from "./components/CompactToast";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <CompactToastProvider>
      <App />
    </CompactToastProvider>
  </React.StrictMode>,
);
