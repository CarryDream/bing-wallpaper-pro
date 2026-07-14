import { Toast } from "@heroui/react";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <Toast.Provider placement="top end" maxVisibleToasts={3} />
    <App />
  </React.StrictMode>,
);
