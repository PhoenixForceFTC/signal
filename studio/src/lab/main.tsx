import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../styles.css";
import "./lab.css";
import { LabApp } from "./LabApp";

const root = document.getElementById("root");
if (!root) throw new Error("lab.html is missing the #root element");

createRoot(root).render(
  <StrictMode>
    <LabApp />
  </StrictMode>,
);
