import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { type Sea, SeaLook } from "../contract.ts";
import { paintSolid, wearSea } from "./hold.ts";
import { seaPreview } from "./preview.ts";
import { SeaQuickControls } from "./quick-controls.tsx";
import type { Sea as SeaRenderer } from "./sea.ts";

const SOLID_QUERY = "(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)";

/**
 * Mounts the ocean canvas behind Pi Roam while the plugin is enabled, and updates it live from the user's preference
 * (or the in-flight slider preview).
 */
export function SeaHold() {
	const [saved] = usePreference(SeaLook);
	const moving = useSyncExternalStore(seaPreview.listen, seaPreview.now);
	const current: Sea = useMemo(() => (moving ? { ...saved, ...moving } : saved), [saved, moving]);
	const latest = useRef<Sea>(current);
	const renderer = useRef<SeaRenderer | null>(null);
	const [solid, setSolid] = useState(() => matchMedia(SOLID_QUERY).matches);
	latest.current = current;

	useEffect(() => {
		const query = matchMedia(SOLID_QUERY);
		const update = () => setSolid(query.matches);
		update();
		query.addEventListener("change", update);
		return () => query.removeEventListener("change", update);
	}, []);

	useEffect(() => {
		const mounted = wearSea(latest.current);
		renderer.current = mounted.sea;
		return () => {
			renderer.current = null;
			mounted.dispose();
		};
	}, []);

	useEffect(() => {
		const root = document.documentElement;
		if (solid) root.setAttribute("data-ocean-solid", "");
		else root.removeAttribute("data-ocean-solid");
		return () => root.removeAttribute("data-ocean-solid");
	}, [solid]);

	useEffect(() => {
		paintSolid(solid ? 0 : current.glass);
		renderer.current?.set(current);
	}, [current, solid]);

	return <SeaQuickControls />;
}
