// The showcase: an editor with a live preview, built into dist/ for GitHub Pages.
// The package has its own config, vite.lib.config.ts.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	// Relative, so that the site works under any path, such as /MarkDownConverter/ on GitHub Pages.
	base: "./",
	plugins: [react()],
});
