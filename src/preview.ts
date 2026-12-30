import type { Sea } from "../contract.ts";

/** Live preview while the user drags a slider, before the value is saved to the server. */
let previewSea: Partial<Sea> | undefined;
const listeners = new Set<() => void>();

export const seaPreview = {
	now: (): Partial<Sea> | undefined => previewSea,
	put: (next: Partial<Sea> | undefined): void => {
		previewSea = next;
		for (const listener of listeners) listener();
	},
	listen: (listener: () => void): (() => void) => {
		listeners.add(listener);
		return () => listeners.delete(listener);
	},
};
