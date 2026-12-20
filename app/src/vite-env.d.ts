/// <reference types="vite/client" />

import type { HostGlobals } from "./types/index.ts";

// The showcase defines the globals the generated HTML calls.
declare global {
	interface Window extends HostGlobals {}
}
