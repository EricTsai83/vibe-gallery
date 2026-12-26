import { createRoot } from "react-dom/client";
import App from "./app";
import "./style.css";
import "./postcard.css";
import "./sections.css";
import "./dialog.css";

if (window.self !== window.top) document.body.classList.add("gallery-frame");
createRoot(document.getElementById("root")!).render(<App />);
