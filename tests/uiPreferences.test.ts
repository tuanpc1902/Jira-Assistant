import assert from "node:assert/strict";
import test from "node:test";
import {
  defaultUIPreferences,
  normalizeUIPreferences,
  parseUIPreferences,
} from "../src/uiPreferences.ts";

test("missing, damaged or unsupported preferences recover to a usable layout", () => {
  for (const raw of [
    null,
    "",
    "{broken",
    "null",
    "[]",
    "42",
    '{"version":2,"zoom":150}',
  ]) {
    assert.deepEqual(parseUIPreferences(raw), defaultUIPreferences);
  }
});

test("saved personal layout survives serialization without unknown fields", () => {
  const personal = {
    version: 1,
    sidebar: "icon",
    zoom: 125,
    density: "compact",
    contentWidth: "contained",
    reduceMotion: true,
  };
  const restored = parseUIPreferences(
    JSON.stringify({ ...personal, token: "must-not-propagate" }),
  );
  assert.deepEqual(restored, personal);
  assert.equal("token" in restored, false);
});

test("zoom cannot make the interface unreachable through corrupt storage", () => {
  for (const [saved, expected] of [
    [0, 75],
    [-100, 75],
    [10000, 150],
    [123, 125],
    [NaN, 100],
    [Infinity, 100],
    ["150", 100],
    [null, 100],
  ]) {
    assert.equal(
      normalizeUIPreferences({ version: 1, zoom: saved }).zoom,
      expected,
    );
  }
});

test("wrong enum and boolean types do not silently enable presentation options", () => {
  assert.deepEqual(
    normalizeUIPreferences({
      version: 1,
      sidebar: "hidden",
      density: false,
      contentWidth: [],
      reduceMotion: "false",
    }),
    defaultUIPreferences,
  );
});
