// The sea's look on the server: it declares the person's preference, so the base stores it and every page of theirs
// reads it.
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { SeaLook } from "./contract.ts";

export default defineFacet((_host, self) => {
	self.contribute(Preferences, [SeaLook]);
});
