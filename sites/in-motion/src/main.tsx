import { createRoot } from "react-dom/client";
import Home from "./home";
import "./style.css";

// The downloadable HTML supplies its images inline for offline playback.
const artwork = document.getElementById("artwork")?.textContent;
createRoot(document.getElementById("root")!).render(
  <Home artwork={artwork ? JSON.parse(artwork) : undefined} />,
);
