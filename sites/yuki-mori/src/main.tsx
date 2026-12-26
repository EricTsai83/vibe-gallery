import { createRoot } from "react-dom/client";
import App from "./app";
import "./style.css";
import "./studio.css";

if (window.self !== window.top) document.body.classList.add("gallery-frame");
createRoot(document.getElementById("root")!).render(<App />);
