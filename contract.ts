// The plugin's one shared piece of data: the person's sea. Its schema is checked on every write, and both facets read
// it (the server declares it, the page wears it).
import { bool, int, obj } from "@earendil-works/pi-roam/v1";
import { openSeaPlugin } from "./plugin.ts";

/**
 * How the sea looks and how much of it the page lets through.
 *
 * - `sea`: how big the waves are, from 0 (a millpond) to 100 (a swell).
 * - `sun`: where the day stands, from 0 (dawn) to 100 (noon high); ignored while `cycle` turns.
 * - `glass`: how much of the sea shows through floating chrome (sidebar, header, tabs, dialogs), from 0 (solid) to 100 (all sea).
 * - `chatGlass`: how much of the sea shows through the conversation transcript pane, from 0 (solid) to 100 (clear).
 * - `settingsGlass`: how much of the sea shows through Settings pages, from 0 (solid) to 100 (clear).
 * - `composerGlass`: how much of the sea shows through the message composer box, from 0 (solid) to 100 (clear).
 * - `cycle`: the day turns by itself, from dawn to dusk and around again.
 * - `motion`: the waves move. Off, the sea stands still as a photograph.
 */
export type Sea = {
	readonly sea: number;
	readonly sun: number;
	readonly glass: number;
	readonly chatGlass: number;
	readonly settingsGlass: number;
	readonly composerGlass: number;
	readonly cycle: boolean;
	readonly motion: boolean;
};

/** A calm sea, mid-afternoon, balanced frosted surfaces, with the day turning and the waves moving. */
export const DEFAULT_SEA: Sea = {
	sea: 45,
	sun: 30,
	glass: 40,
	chatGlass: 16,
	settingsGlass: 14,
	composerGlass: 34,
	cycle: true,
	motion: true,
};

const migrate = (value: unknown, fromVersion: number): Sea => {
	const raw = typeof value === "object" && value !== null ? (value as Partial<Sea>) : {};
	if (fromVersion < 2) {
		return {
			sea: typeof raw.sea === "number" ? raw.sea : DEFAULT_SEA.sea,
			sun: typeof raw.sun === "number" ? raw.sun : DEFAULT_SEA.sun,
			glass: typeof raw.glass === "number" ? raw.glass : DEFAULT_SEA.glass,
			chatGlass: DEFAULT_SEA.chatGlass,
			settingsGlass: DEFAULT_SEA.settingsGlass,
			composerGlass: DEFAULT_SEA.composerGlass,
			cycle: typeof raw.cycle === "boolean" ? raw.cycle : DEFAULT_SEA.cycle,
			motion: typeof raw.motion === "boolean" ? raw.motion : DEFAULT_SEA.motion,
		};
	}
	return DEFAULT_SEA;
};

/** The person's sea, on all of their pages. */
export const SeaLook = openSeaPlugin.preference<Sea>("look", {
	version: 2,
	schema: obj({
		sea: int({ min: 0, max: 100 }),
		sun: int({ min: 0, max: 100 }),
		glass: int({ min: 0, max: 100 }),
		chatGlass: int({ min: 0, max: 100 }),
		settingsGlass: int({ min: 0, max: 100 }),
		composerGlass: int({ min: 0, max: 100 }),
		cycle: bool(),
		motion: bool(),
	}),
	default: DEFAULT_SEA,
	migrate,
});
