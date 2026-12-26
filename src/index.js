import React from "react";
import ReactDOM from "react-dom/client";
import "@/index.css";
import App from "@/App";
import { AB_VARIANT } from "@/ab/variant";

// Makes the build's variant readable from the DOM (and by any verification
// script) without exposing the Worker's HttpOnly assignment cookie.
if (AB_VARIANT) {
  document.documentElement.dataset.abVariant = AB_VARIANT;
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
