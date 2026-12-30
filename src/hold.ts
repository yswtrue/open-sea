// Wearing the sea: the canvas behind the page, the scrim over it, and the page's own colours turned to glass. The
// attributes and the canvas are taken away when the plugin goes, so nothing of it stays.
import { type Look, type Sea, startSea } from "./sea.ts";

const ROOT = document.documentElement;

/**
 * How solid floating glass panels (sidebar, composer, tabs) stay.
 * At glass=0 -> 100% solid. At glass=40 -> 66% solid. At glass=100 -> 22% solid.
 */
const panelFirmOf = (glass: number): number => Math.round(100 - Math.min(Math.max(glass, 0), 100) * 0.78);

/*
 * How strong the single scrim over the ocean canvas is.
 * Keep it very light so the sky gradient, sunset glow and deep ocean colours stay crisp like the original Open Sea.
 * At glass=0 -> 100% solid. At glass=40 -> 8%. At glass=100 -> 0%.
 */
const scrimOf = (glass: number): number => Math.max(0, Math.round((100 - Math.min(Math.max(glass, 0), 100)) * 0.14));

/**
 * Puts the sea on the page and answers the renderer handle plus what takes everything away. `look.glass` is how much
 * of the sea shows through; a browser without WebGL2 keeps the still sea CSS paints.
 */
export function wearSea(look: Look): { sea: Sea | null; dispose: () => void } {
	const canvas = document.createElement("canvas");
	canvas.setAttribute("data-ocean-sea", "");
	canvas.setAttribute("aria-hidden", "true");
	const scrim = document.createElement("div");
	scrim.setAttribute("data-ocean-scrim", "");
	scrim.setAttribute("aria-hidden", "true");

	ROOT.setAttribute("data-ocean", "");
	paintSolid(look.glass);

	document.body.prepend(scrim, canvas);
	const sea = startSea(canvas, look);
	if (sea === null) canvas.setAttribute("data-still", "");

	return {
		sea,
		dispose: () => {
			sea?.dispose();
			canvas.remove();
			scrim.remove();
			ROOT.removeAttribute("data-ocean");
			ROOT.style.removeProperty("--ocean-firm");
			ROOT.style.removeProperty("--ocean-scrim");
		},
	};
}

/** The page's two depths, from how much of the sea shows through (`ocean.css` reads them). */
export function paintSolid(glass: number): void {
	const g = Math.min(Math.max(glass, 0), 100);
	const firm = g === 0 ? 100 : panelFirmOf(g);
	const scrim = g === 0 ? 100 : scrimOf(g);
	ROOT.style.setProperty("--ocean-firm", `${firm}%`);
	ROOT.style.setProperty("--ocean-scrim", `${scrim}%`);
}
