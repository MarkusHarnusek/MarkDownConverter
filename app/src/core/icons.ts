import type { MessageType } from "../types/index.ts";

/**
 * Icon URLs used in the generated HTML, resolved relative to this module (not the page), so
 * they work with or without a bundler. Static `new URL(..., import.meta.url)` calls let Vite
 * fingerprint or inline the files at build time.
 */
export const ICONS: Readonly<Record<MessageType | "copy", string>> = {
	copy: new URL("../assets/icons/copy.svg", import.meta.url).href,
	positive: new URL("../assets/icons/circle-check.svg", import.meta.url).href,
	warning: new URL("../assets/icons/triangle-exclamation.svg", import.meta.url).href,
	negative: new URL("../assets/icons/cancel.svg", import.meta.url).href,
	info: new URL("../assets/icons/circle-info.svg", import.meta.url).href,
};
