#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { comparePair } = require("./generation-pair-regression.cjs");

const fixtures = JSON.parse(fs.readFileSync(
  path.join(__dirname, "..", "fixtures", "generation-pair-regression-cases.json"),
  "utf8"
));

const byId = Object.fromEntries(fixtures.map(pair => [pair.pair_id, pair]));
const tempoConflict = comparePair(byId["PAIR-TEMPO-KEY-CONFLICT"]);
assert.equal(tempoConflict.status, "CONTRADICTORY");
assert.ok(tempoConflict.flags.includes("bpm_estimate_disagreement"));
assert.ok(tempoConflict.flags.includes("key_estimate_disagreement"));
assert.equal(tempoConflict.automatic_winner, null);

const aligned = comparePair(byId["PAIR-TECHNICAL-ALIGNMENT"]);
assert.equal(aligned.status, "ALIGNED");
assert.deepEqual(aligned.flags, []);
assert.equal(aligned.automatic_winner, null);

const arrangement = comparePair(byId["PAIR-ARRANGEMENT-DIVERGENCE"]);
assert.equal(arrangement.status, "ARRANGEMENT_DIVERGENCE");
assert.ok(arrangement.flags.includes("runtime_divergence"));
assert.ok(arrangement.flags.includes("section_map_divergence"));
assert.equal(arrangement.automatic_winner, null);

const pending = comparePair(byId["PAIR-ANALYSIS-PENDING"]);
assert.equal(pending.status, "UNKNOWN");
assert.ok(pending.flags.includes("analysis_incomplete"));

console.log(JSON.stringify({
  status: "PROVEN",
  test: "AUDIO-PAIR-REGRESSION-001",
  fixtures: fixtures.length,
  checks: [
    "tempo/key disagreement is flagged",
    "matching timing and key remain aligned",
    "runtime/section divergence is kept separate from tempo/key conflict",
    "incomplete analysis remains UNKNOWN",
    "no automatic take winner is ever selected"
  ]
}, null, 2));
