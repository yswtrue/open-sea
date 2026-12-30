import { Button } from "@earendil-works/elanor-react";
import { ErrorLine, SwitchRow, useAction, useMessages, ValueRow } from "@earendil-works/pi-roam/v1/web";
import { type PreferenceControlProps, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_SEA, type Sea, SeaLook } from "../contract.ts";
import { messages } from "../messages.ts";
import { seaPreview } from "./preview.ts";
import styles from "./rows.module.css";

/** Wait briefly after the last drag event before saving to the server. */
const CHOSEN_MS = 300;

/** The Open Sea preference rows: wave size, daylight, automatic cycle, motion and glass transparency. */
export function SeaRows(_props: PreferenceControlProps) {
	const [saved, set] = usePreference(SeaLook);
	const { t } = useMessages(messages);
	const action = useAction();
	const [refusal, setRefusal] = useState<string>();
	const [draft, setDraft] = useState<Partial<Sea>>();
	const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
	const latest = useRef({ turn: 0, sea: saved });

	useEffect(() => {
		if (draft === undefined) {
			latest.current.sea = saved;
		}
	}, [saved, draft]);

	const rest = () => {
		seaPreview.put(undefined);
		setDraft(undefined);
	};

	const save = async (change: Partial<Sea>) => {
		const mine = ++latest.current.turn;
		const next: Sea = { ...latest.current.sea, ...change };
		latest.current.sea = next;
		setRefusal(undefined);
		const result = await action.overlap((ctx) => set(next, ctx));
		if (mine !== latest.current.turn) return;
		if (result.kind === "failed") setRefusal(result.error);
		else latest.current.sea = next;
		rest();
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
		else seaPreview.put(undefined);
	};
	useEffect(() => () => leave.current(), []);

	const shown: Sea = draft ? { ...saved, ...draft } : saved;

	return (
		<>
			<ValueRow
				control={
					<span className={styles.slider}>
						<input
							aria-label={t("waves")}
							max={100}
							min={0}
							onChange={(event) => slide("sea", event.currentTarget.valueAsNumber)}
							style={{ "--at": shown.sea / 100 } as object}
							type="range"
							value={shown.sea}
						/>
						<output aria-hidden="true">{t("percent", shown.sea)}</output>
					</span>
				}
				description={t("wavesLine")}
				label={t("waves")}
			/>
			<ValueRow
				control={
					<span className={styles.slider}>
						<input
							aria-label={t("sun")}
							max={100}
							min={0}
							onChange={(event) => slide("sun", event.currentTarget.valueAsNumber)}
							style={{ "--at": shown.sun / 100 } as object}
							type="range"
							value={shown.sun}
						/>
						<output aria-hidden="true">{t("percent", shown.sun)}</output>
					</span>
				}
				description={t("sunLine")}
				label={t("sun")}
			/>
			<ValueRow
				control={
					<span className={styles.slider}>
						<input
							aria-label={t("glass")}
							max={100}
							min={0}
							onChange={(event) => slide("glass", event.currentTarget.valueAsNumber)}
							style={{ "--at": shown.glass / 100 } as object}
							type="range"
							value={shown.glass}
						/>
						<output aria-hidden="true">{t("percent", shown.glass)}</output>
					</span>
				}
				description={t("glassLine")}
				label={t("glass")}
			/>
			<ValueRow
				control={
					<span className={styles.slider}>
						<input
							aria-label={t("chatGlass")}
							max={100}
							min={0}
							onChange={(event) => slide("chatGlass", event.currentTarget.valueAsNumber)}
							style={{ "--at": shown.chatGlass / 100 } as object}
							type="range"
							value={shown.chatGlass}
						/>
						<output aria-hidden="true">{t("percent", shown.chatGlass)}</output>
					</span>
				}
				description={t("chatGlassLine")}
				label={t("chatGlass")}
			/>
			<ValueRow
				control={
					<span className={styles.slider}>
						<input
							aria-label={t("settingsGlass")}
							max={100}
							min={0}
							onChange={(event) => slide("settingsGlass", event.currentTarget.valueAsNumber)}
							style={{ "--at": shown.settingsGlass / 100 } as object}
							type="range"
							value={shown.settingsGlass}
						/>
						<output aria-hidden="true">{t("percent", shown.settingsGlass)}</output>
					</span>
				}
				description={t("settingsGlassLine")}
				label={t("settingsGlass")}
			/>
			<ValueRow
				control={
					<span className={styles.slider}>
						<input
							aria-label={t("composerGlass")}
							max={100}
							min={0}
							onChange={(event) => slide("composerGlass", event.currentTarget.valueAsNumber)}
							style={{ "--at": shown.composerGlass / 100 } as object}
							type="range"
							value={shown.composerGlass}
						/>
						<output aria-hidden="true">{t("percent", shown.composerGlass)}</output>
					</span>
				}
				description={t("composerGlassLine")}
				label={t("composerGlass")}
			/>
			<SwitchRow
				checked={shown.cycle}
				description={t("cycleLine")}
				label={t("cycle")}
				onChange={(cycle) => void save({ cycle })}
			/>
			<SwitchRow
				checked={shown.motion}
				description={t("motionLine")}
				label={t("motion")}
				onChange={(motion) => void save({ motion })}
			/>
			<ValueRow
				control={
					<Button density="compact" hierarchy="secondary" onClick={() => void save(DEFAULT_SEA)}>
						{t("reset")}
					</Button>
				}
				description={t("titleLine")}
				label={t("reset")}
			/>
			{refusal === undefined ? null : (
				<li>
					<ErrorLine text={refusal} />
				</li>
			)}
		</>
	);
}
