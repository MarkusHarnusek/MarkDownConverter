// Builds the package into lib/: the library, its React entry point and the stylesheet.
// The showcase has the default config (vite.config is absent) and builds into dist/.
import { cpSync } from "node:fs";
import { defineConfig } from "vite";

const FONT = "assets/fonts/league-spartan";

export default defineConfig({
	publicDir: false,
	build: {
		outDir: "lib",
		emptyOutDir: true,
		target: "es2022",
		minify: false,
		sourcemap: true,
		lib: {
			entry: { index: "src/index.ts", react: "src/react/index.ts" },
			formats: ["es"],
		},
		rollupOptions: {
			external: ["react", "react/jsx-runtime"],
			output: { chunkFileNames: "shared-[hash].js" },
		},
	},
	plugins: [
		{
			// The stylesheet is not imported by the code, so it is copied with the one font it uses.
			name: "copy-styles",
			closeBundle() {
				cpSync("src/markdown-styles.css", "lib/styles.css");
				cpSync(`src/${FONT}/LeagueSpartan-VariableFont_wght.ttf`, `lib/${FONT}/LeagueSpartan-VariableFont_wght.ttf`);
				cpSync(`src/${FONT}/OFL.txt`, `lib/${FONT}/OFL.txt`);
			},
		},
	],
});
