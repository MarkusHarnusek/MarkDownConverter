// The showcase: an editor with a live preview, deployed to GitHub Pages. Not part of the library.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../markdown-styles.css";
import "./showcase.css";
import { App } from "./App.tsx";

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
