import { Button, Popover } from "@earendil-works/elanor-react";
import { CloseSmallIcon, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useEffect, useRef, useState } from "react";
import { type Sea, SeaLook } from "../contract.ts";
import { messages } from "../messages.ts";
import { seaPreview } from "./preview.ts";
import styles from "./quick-controls.module.css";

const CHOSEN_MS = 280;

/** Subtle wave glyph matching Open Sea's quick control button. */
function WaveIcon() {
	return (
		<svg
			aria-hidden="true"
			fill="none"
			height="16"
			stroke="currentColor"
			strokeWidth="1.6"
			viewBox="0 0 24 24"
			width="16"
		>
			<path d="M2 12c2.5-3.5 5.5-3.5 8 0s5.5 3.5 8 0c1.2-1.7 2.5-2.6 4-2.8" strokeLinecap="round" />
			<path d="M2 17c2.5-3.5 5.5-3.5 8 0s5.5 3.5 8 0c1.2-1.7 2.5-2.6 4-2.8" strokeLinecap="round" />
		</svg>
	);
}

/**
 * Floating lower-left quick control button for Open Sea, mirroring DSH's Skin settings panel.
 * Opens a compact popover to adjust waves, daylight, glass transparency, auto cycle and wave motion on the spot.
 */
export function SeaQuickControls() {
	const [saved, set] = usePreference(SeaLook);
	const { t } = useMessages(messages);
	const action = useAction();
	const [open, setOpen] = useState(false);
	const [draft, setDraft] = useState<Partial<Sea>>();
	const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
	const latest = useRef({ turn: 0, sea: saved });

	useEffect(() => {
		latest.current.sea = saved;
	}, [saved]);

	const rest = () => {
		seaPreview.put(undefined);
		setDraft(undefined);
	};

	const save = async (change: Partial<Sea>) => {
		const mine = ++latest.current.turn;
		const next: Sea = { ...latest.current.sea, ...change };
		latest.current.sea = next;
		await action.overlap((ctx) => set(next, ctx));
		if (mine !== latest.current.turn) return;
		rest();
	};

	const slide = (key: "sea" | "sun" | "glass", value: number) => {
		const extra: Partial<Sea> = key === "sun" ? { cycle: false } : {};
		const nextDraft: Partial<Sea> = { ...(seaPreview.now() ?? {}), ...extra, [key]: value };
		seaPreview.put(nextDraft);
		setDraft(nextDraft);
		clearTimeout(wait.current);
		wait.current = setTimeout(() => void save(nextDraft), CHOSEN_MS);
	};

	const leave = useRef(() => {});
	leave.current = () => {
		clearTimeout(wait.current);
		const pending = seaPreview.now();
		if (pending !== undefined) void save(pending);
	};
	useEffect(() => () => leave.current(), []);

	const shown: Sea = draft ? { ...saved, ...draft } : saved;

	return (
		<div className={styles.anchor} data-ocean-quick="">
			<Popover.Root onOpenChange={setOpen} open={open}>
				<Popover.Trigger
					render={
						<button
							aria-label={t("skinSettings")}
							className={styles.trigger}
							title={t("skinSettings")}
							type="button"
						>
							<WaveIcon />
						</button>
					}
				/>
				<Popover.Portal>
					<Popover.Positioner align="start" side="top" sideOffset={10}>
						<Popover.Popup className={styles.panel} data-ocean-quick-panel="">
							<div className={styles.header}>
								<span className={styles.title}>{t("skinSettings")}</span>
								<Button
									aria-label={t("close")}
									density="compact"
									hierarchy="tertiary"
									onClick={() => setOpen(false)}
								>
									<CloseSmallIcon />
								</Button>
							</div>
							<label className={styles.row}>
								<div className={styles.rowTop}>
									<span>{t("waves")}</span>
									<output>{t("percent", shown.sea)}</output>
								</div>
								<input
									className={styles.range}
									max={100}
									min={0}
									onChange={(event) => slide("sea", event.currentTarget.valueAsNumber)}
									style={{ "--at": shown.sea / 100 } as object}
									type="range"
									value={shown.sea}
								/>
							</label>
							<label className={styles.row}>
								<div className={styles.rowTop}>
									<span>{t("sun")}</span>
									<output>{t("percent", shown.sun)}</output>
								</div>
								<input
									className={styles.range}
									max={100}
									min={0}
									onChange={(event) => slide("sun", event.currentTarget.valueAsNumber)}
									style={{ "--at": shown.sun / 100 } as object}
									type="range"
									value={shown.sun}
								/>
							</label>
							<label className={styles.row}>
								<div className={styles.rowTop}>
									<span>{t("glass")}</span>
									<output>{t("percent", shown.glass)}</output>
								</div>
								<input
									className={styles.range}
									max={100}
									min={0}
									onChange={(event) => slide("glass", event.currentTarget.valueAsNumber)}
									style={{ "--at": shown.glass / 100 } as object}
									type="range"
									value={shown.glass}
								/>
							</label>
							<div className={styles.toggles}>
								<button
									aria-pressed={shown.cycle}
									className={styles.chip}
									data-active={shown.cycle ? "" : undefined}
									onClick={() => void save({ cycle: !shown.cycle })}
									type="button"
								>
									{t("cycleShort")}
								</button>
								<button
									aria-pressed={shown.motion}
									className={styles.chip}
									data-active={shown.motion ? "" : undefined}
									onClick={() => void save({ motion: !shown.motion })}
									type="button"
								>
									{t("motionShort")}
								</button>
							</div>
						</Popover.Popup>
					</Popover.Positioner>
				</Popover.Portal>
			</Popover.Root>
		</div>
	);
}
