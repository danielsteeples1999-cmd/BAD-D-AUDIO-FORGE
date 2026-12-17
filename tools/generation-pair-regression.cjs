#!/usr/bin/env node
"use strict";

const fs = require("node:fs");

const DEFAULTS = Object.freeze({
  bpmTolerance: 3,
  durationDivergenceRatio: 0.20,
  sectionDivergenceRatio: 0.30
});

function ratioDifference(a, b) {
  const max = Math.max(Math.abs(a), Math.abs(b));
  return max === 0 ? 0 : Math.abs(a - b) / max;
}

function comparePair(pair, options = {}) {
  const thresholds = { ...DEFAULTS, ...options };
  if (!pair || !Array.isArray(pair.takes) || pair.takes.length !== 2) {
    throw new TypeError("pair.takes must contain exactly two takes");
  }

  const [a, b] = pair.takes;
  const required = ["bpm", "key", "time_signature", "duration_s", "section_count"];
  const missing = [a, b].some(take =>
    take.analysis_status !== "complete" ||
    required.some(field => take[field] === null || take[field] === undefined)
  );

  if (missing) {
    return {
      pair_id: pair.pair_id || "unknown",
      status: "UNKNOWN",
      flags: ["analysis_incomplete"],
      metrics: {},
      recommended_action: "wait_for_complete_analysis",
      automatic_winner: null
    };
  }

  const bpmDelta = Math.abs(a.bpm - b.bpm);
  const durationDeltaRatio = ratioDifference(a.duration_s, b.duration_s);
  const sectionDeltaRatio = ratioDifference(a.section_count, b.section_count);
  const flags = [];

  if (bpmDelta > thresholds.bpmTolerance) flags.push("bpm_estimate_disagreement");
  if (String(a.key).trim().toLowerCase() !== String(b.key).trim().toLowerCase()) {
    flags.push("key_estimate_disagreement");
  }
  if (String(a.time_signature).trim() !== String(b.time_signature).trim()) {
    flags.push("meter_disagreement");
  }
  if (durationDeltaRatio > thresholds.durationDivergenceRatio) {
    flags.push("runtime_divergence");
  }
  if (sectionDeltaRatio > thresholds.sectionDivergenceRatio) {
    flags.push("section_map_divergence");
  }

  const technicalConflict = flags.some(flag =>
    ["bpm_estimate_disagreement", "key_estimate_disagreement", "meter_disagreement"].includes(flag)
  );
  const arrangementDivergence = flags.some(flag =>
    ["runtime_divergence", "section_map_divergence"].includes(flag)
  );

  const status = technicalConflict
    ? "CONTRADICTORY"
    : arrangementDivergence
      ? "ARRANGEMENT_DIVERGENCE"
      : "ALIGNED";

  return {
    pair_id: pair.pair_id || "unknown",
    status,
    flags,
    metrics: {
      bpm_delta: Number(bpmDelta.toFixed(2)),
      duration_delta_ratio: Number(durationDeltaRatio.toFixed(4)),
      section_count_delta_ratio: Number(sectionDeltaRatio.toFixed(4))
    },
    recommended_action: technicalConflict
      ? "independent_timing_and_key_review"
      : arrangementDivergence
        ? "review_arrangement_and_dj_use_case"
        : "eligible_for_preference_review",
    automatic_winner: null
  };
}

if (require.main === module) {
  const inputPath = process.argv[2];
  if (!inputPath || !fs.existsSync(inputPath)) {
    console.error(JSON.stringify({
      status: "BLOCKED",
      reason: "input_json_missing",
      usage: "node tools/generation-pair-regression.cjs <pair-json>"
    }, null, 2));
    process.exit(2);
  }
  const input = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  const output = Array.isArray(input) ? input.map(comparePair) : comparePair(input);
  console.log(JSON.stringify(output, null, 2));
}

module.exports = { comparePair, DEFAULTS };
