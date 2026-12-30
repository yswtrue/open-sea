import { Button, Popover } from "@earendil-works/elanor-react";
import { CloseSmallIcon, RefreshIcon, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_SEA, type Sea, SeaLook } from "../contract.ts";
import { messages } from "../messages.ts";
import { seaPreview } from "./preview.ts";
import styles from "./quick-controls.module.css";

const CHOSEN_MS = 280;

type SliderProps = {
	label: string;
	value: number;
	percentText: string;
	onChange: (value: number) => void;
};

function QuickSlider({ label, value, percentText, onChange }: SliderProps) {
	return (
		<div className={styles.row}>
			<div className={styles.rowTop}>
				<span>{label}</span>
				<output>{percentText}</output>
			</div>
			<input
				aria-label={label}
				className={styles.range}
				max={100}
				min={0}
				onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
				onInput={(event) => onChange(event.currentTarget.valueAsNumber)}
				onPointerDown={(event) => event.stopPropagation()}
				style={{ "--at": value / 100 } as object}
				type="range"
				value={value}
			/>
		</div>
	);
}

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
	const latest = useRef<Sea>(saved);
	latest.current = saved;

	const save = async (change: Partial<Sea>) => {
		const next: Sea = { ...latest.current, ...change };
		// Immediately update the display ref so subsequent save calls have the right base
		latest.current = next;
		await action.overlap((ctx) => set(next, ctx));
		seaPreview.put(undefined);
		setDraft(undefined);
	};

	const slide = (key: "sea" | "sun" | "glass" | "chatGlass" | "settingsGlass" | "composerGlass", value: number) => {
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
						<Popover.Popup
							className={styles.panel}
							data-ocean-quick-panel=""
							onPointerDown={(event) => event.stopPropagation()}
						>
							<div className={styles.header}>
								<span className={styles.title}>{t("skinSettings")}</span>
								<Button
									aria-label={t("reset")}
									density="compact"
									hierarchy="tertiary"
									onClick={() => void save(DEFAULT_SEA)}
									title={t("reset")}
								>
									<RefreshIcon />
								</Button>
								<Button
									aria-label={t("close")}
									density="compact"
									hierarchy="tertiary"
									onClick={() => setOpen(false)}
								>
									<CloseSmallIcon />
								</Button>
							</div>
							<QuickSlider
								label={t("waves")}
								onChange={(v) => slide("sea", v)}
								percentText={t("percent", shown.sea)}
								value={shown.sea}
							/>
							<QuickSlider
								label={t("sun")}
								onChange={(v) => slide("sun", v)}
								percentText={t("percent", shown.sun)}
								value={shown.sun}
							/>
							<QuickSlider
								label={t("glass")}
								onChange={(v) => slide("glass", v)}
								percentText={t("percent", shown.glass)}
								value={shown.glass}
							/>
							<QuickSlider
								label={t("chatGlass")}
								onChange={(v) => slide("chatGlass", v)}
								percentText={t("percent", shown.chatGlass)}
								value={shown.chatGlass}
							/>
							<QuickSlider
								label={t("settingsGlass")}
								onChange={(v) => slide("settingsGlass", v)}
								percentText={t("percent", shown.settingsGlass)}
								value={shown.settingsGlass}
							/>
							<QuickSlider
								label={t("composerGlass")}
								onChange={(v) => slide("composerGlass", v)}
								percentText={t("percent", shown.composerGlass)}
								value={shown.composerGlass}
							/>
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
