import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { pageHold } from "@earendil-works/pi-roam/v1/web";
import { preferenceView } from "@earendil-works/pi-roam/v1/web/preferences";
import "./src/ocean.css";
import { SeaLook } from "./contract.ts";
import { messages } from "./messages.ts";
import { SeaHold } from "./src/sea-hold.tsx";
import { SeaRows } from "./src/sea-rows.tsx";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	preferenceView(self, {
		preference: SeaLook,
		title: messages.message("title"),
		group: messages.message("group"),
		description: messages.message("titleLine"),
		component: SeaRows,
	});
	pageHold(self, SeaHold);
});
