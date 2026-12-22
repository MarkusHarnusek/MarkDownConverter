import { useImperativeHandle, useRef, type Ref } from "react";
import { MarkdownFrame } from "../react/index.ts";
import guide from "./install.mdp?raw";

export interface InstallDialogHandle {
	open(): void;
}

/** How to use the package, written in .mdp and shown by the package itself. */
export function InstallDialog({ ref }: { ref?: Ref<InstallDialogHandle> }) {
	const dialog = useRef<HTMLDialogElement>(null);
	useImperativeHandle(ref, () => ({ open: () => dialog.current?.showModal() }));

	return (
		<dialog
			ref={dialog}
			className="install"
			aria-labelledby="install-title"
			// The dialog has no padding, so a click on the dialog itself is a click on the backdrop.
			onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
		>
			<div className="install-body">
				<header className="install-head">
					<h2 id="install-title">Install</h2>
					<button type="button" className="tool" onClick={() => dialog.current?.close()}>
						Close
					</button>
				</header>
				<MarkdownFrame source={guide} className="install-frame" />
			</div>
		</dialog>
	);
}
