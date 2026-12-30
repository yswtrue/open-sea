// Wearing the sea: the canvas behind the page, the scrim over it, and the page's own colours turned to glass. The
// attributes and the canvas are taken away when the plugin goes, so nothing of it stays.
import type { Sea as SeaLookValue } from "../contract.ts";
import { type Look, type Sea, startSea } from "./sea.ts";

const ROOT = document.documentElement;

/**
 * Puts the sea on the page and answers the renderer handle plus what takes everything away. `look.glass` is how much
 * of the sea shows through; a browser without WebGL2 keeps the still sea CSS paints.
 */
export function wearSea(look: Look & SeaLookValue): { sea: Sea | null; dispose: () => void } {
	const canvas = document.createElement("canvas");
	canvas.setAttribute("data-ocean-sea", "");
	canvas.setAttribute("aria-hidden", "true");
	const scrim = document.createElement("div");
	scrim.setAttribute("data-ocean-scrim", "");
	scrim.setAttribute("aria-hidden", "true");

	ROOT.setAttribute("data-ocean", "");
	paintSolid(look);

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
			ROOT.style.removeProperty("--ocean-chat-firm");
			ROOT.style.removeProperty("--ocean-settings-firm");
			ROOT.style.removeProperty("--ocean-composer-firm");
			ROOT.style.removeProperty("--ocean-blur");
			ROOT.style.removeProperty("--ocean-chat-blur");
			ROOT.style.removeProperty("--ocean-settings-blur");
			ROOT.style.removeProperty("--ocean-composer-blur");
			ROOT.style.removeProperty("--ocean-scrim");
		},
	};
}

/** The page's per-surface opacities and blur radii (chrome, chat, settings, composer). */
export function paintSolid(look: SeaLookValue, forceSolid = false): void {
	if (forceSolid) {
		ROOT.style.setProperty("--ocean-firm", "100%");
		ROOT.style.setProperty("--ocean-chat-firm", "100%");
		ROOT.style.setProperty("--ocean-settings-firm", "100%");
		ROOT.style.setProperty("--ocean-composer-firm", "100%");
		ROOT.style.setProperty("--ocean-blur", "0px");
		ROOT.style.setProperty("--ocean-chat-blur", "0px");
		ROOT.style.setProperty("--ocean-settings-blur", "0px");
		ROOT.style.setProperty("--ocean-composer-blur", "0px");
		ROOT.style.setProperty("--ocean-scrim", "100%");
		return;
	}
	const clamp = (v: number): number => Math.min(Math.max(v, 0), 100);
	const glass = clamp(look.glass);
	const chat = clamp(look.chatGlass);
	const settings = clamp(look.settingsGlass);
	const composer = clamp(look.composerGlass);

	// Keep frosted blur proportional to opacity; at 100% transparent the pane becomes completely clear (0px blur).
	const blurOf = (transparency: number, maxBlur: number): string =>
		transparency >= 100 ? "0px" : `${Math.round(((100 - transparency) / 100) * maxBlur)}px`;

	ROOT.style.setProperty("--ocean-firm", `${Math.round(100 - glass)}%`);
	ROOT.style.setProperty("--ocean-chat-firm", `${Math.round(100 - chat)}%`);
	ROOT.style.setProperty("--ocean-settings-firm", `${Math.round(100 - settings)}%`);
	ROOT.style.setProperty("--ocean-composer-firm", `${Math.round(100 - composer)}%`);
	ROOT.style.setProperty("--ocean-blur", blurOf(glass, 20));
	ROOT.style.setProperty("--ocean-chat-blur", blurOf(chat, 24));
	ROOT.style.setProperty("--ocean-settings-blur", blurOf(settings, 24));
	ROOT.style.setProperty("--ocean-composer-blur", blurOf(composer, 20));
	ROOT.style.setProperty("--ocean-scrim", `${Math.max(0, Math.round((100 - glass) * 0.14))}%`);
}
