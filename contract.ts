// The plugin's one shared piece of data: the person's sea. Its schema is checked on every write, and both facets read
// it (the server declares it, the page wears it).
import { bool, int, obj } from "@earendil-works/pi-roam/v1";
import { openSeaPlugin } from "./plugin.ts";

/**
 * How the sea looks and how much of it the page lets through.
 *
 * - `sea`: how big the waves are, from 0 (a millpond) to 100 (a swell).
 * - `sun`: where the day stands, from 0 (dawn) to 100 (noon high); ignored while `cycle` turns.
 * - `glass`: how much of the sea shows through the page, from 0 (a solid page) to 100 (all sea).
 * - `cycle`: the day turns by itself, from dawn to dusk and around again.
 * - `motion`: the waves move. Off, the sea stands still as a photograph.
 */
export type Sea = {
	readonly sea: number;
	readonly sun: number;
	readonly glass: number;
	readonly cycle: boolean;
	readonly motion: boolean;
};

/** A calm sea, mid-afternoon, forty percent see-through, with the day turning and the waves moving. */
const FIRST: Sea = { sea: 45, sun: 30, glass: 40, cycle: true, motion: true };

/** The person's sea, on all of their pages. */
export const SeaLook = openSeaPlugin.preference<Sea>("look", {
	version: 1,
	schema: obj({
		sea: int({ min: 0, max: 100 }),
		sun: int({ min: 0, max: 100 }),
		glass: int({ min: 0, max: 100 }),
		cycle: bool(),
		motion: bool(),
	}),
	default: FIRST,
});
