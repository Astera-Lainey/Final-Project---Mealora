import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { migrateOldData } from "./store/migrateOldData";
import "./index.css";

migrateOldData();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
