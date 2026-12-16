import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../styles.css";
import "./site.css";
import { StartPage } from "./StartPage";
import { initMotion } from "./useMotion";

// Before the first render, so the CSS knows from the first frame whether things may move.
initMotion();

const root = document.getElementById("root");
if (!root) throw new Error("start/index.html is missing the #root element");

createRoot(root).render(
  <StrictMode>
    <StartPage />
  </StrictMode>,
);
