// Smoke tests for the sea's shared data: the defaults a fresh install starts from, and the version the
// plugin reports. They guard the values every facet relies on before any page renders.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DEFAULT_SEA, SeaLook } from "../contract.ts";

test("the default sea sits inside its schema ranges", () => {
	for (const key of ["sea", "sun", "glass", "chatGlass", "settingsGlass", "composerGlass"] as const) {
		const value = DEFAULT_SEA[key];
		assert.ok(Number.isInteger(value) && value >= 0 && value <= 100, `${key} is ${value}`);
	}
	assert.equal(typeof DEFAULT_SEA.cycle, "boolean");
	assert.equal(typeof DEFAULT_SEA.motion, "boolean");
});

test("the sea preference is declared", () => {
	assert.ok(SeaLook);
});

test("plugin.json and package.json agree on the version", () => {
	const plugin = JSON.parse(readFileSync(new URL("../plugin.json", import.meta.url), "utf8"));
	const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
	assert.equal(plugin.version, pkg.version);
});
