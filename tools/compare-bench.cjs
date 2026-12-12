#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const DEFAULT_THRESHOLDS = {
  maxNewClippedFrames: 0,
  maxSilentRatioIncrease: 0.005,
  warnRmsDbDelta: 1.0,
  warnIntegratedLufsDelta: 1.0,
  warnTruePeakDbIncrease: 0.5
};

function compareReports(baseline, candidate, thresholds = {}) {
  if (!Array.isArray(baseline?.results) || baseline.results.length === 0 ||
      !Array.isArray(candidate?.results) || candidate.results.length === 0) {
    throw new Error("Both reports must contain at least one result.");
  }
  const limits = { ...DEFAULT_THRESHOLDS, ...thresholds };
  const baseByName = new Map((baseline.results || []).map(item => [path.basename(item.input || ""), item]));
  const comparisons = [];

  for (const current of candidate.results || []) {
    const name = path.basename(current.input || "");
    const previous = baseByName.get(name);
    if (!previous || !previous.sampleMetrics || !current.sampleMetrics) {
      comparisons.push({ input: name, status: "INCOMPARABLE", reason: "missing_matching_sample_metrics" });
      continue;
    }
    const before = previous.sampleMetrics.overall;
    const after = current.sampleMetrics.overall;
    const delta = (a, b) => Number.isFinite(a) && Number.isFinite(b) ? Number((b - a).toFixed(6)) : null;
    const rmsDbDelta = delta(before.rmsDbfs, after.rmsDbfs);
    const silentRatioIncrease = delta(before.silentFrameRatio, after.silentFrameRatio);
    const clippedFrameIncrease = delta(before.clippedFrames, after.clippedFrames);
    const flags = [];
    if (clippedFrameIncrease !== null && clippedFrameIncrease > limits.maxNewClippedFrames) flags.push("NEW_CLIPPED_FRAMES");
    if (silentRatioIncrease !== null && silentRatioIncrease > limits.maxSilentRatioIncrease) flags.push("SILENCE_RATIO_INCREASE");
    if (rmsDbDelta !== null && Math.abs(rmsDbDelta) > limits.warnRmsDbDelta) flags.push("RMS_CHANGED");

    const beforeR128 = previous.independentR128?.metrics;
    const afterR128 = current.independentR128?.metrics;
    const integratedLufsDelta = beforeR128 && afterR128
      ? delta(beforeR128.integratedLufs, afterR128.integratedLufs) : null;
    const truePeakDelta = beforeR128 && afterR128
      ? delta(beforeR128.truePeakDbtp, afterR128.truePeakDbtp) : null;
    if (integratedLufsDelta !== null && Math.abs(integratedLufsDelta) > limits.warnIntegratedLufsDelta) flags.push("INTEGRATED_LOUDNESS_CHANGED");
    if (truePeakDelta !== null && truePeakDelta > limits.warnTruePeakDbIncrease) flags.push("TRUE_PEAK_INCREASED");

    comparisons.push({
      input: name,
      status: flags.some(flag => flag === "NEW_CLIPPED_FRAMES" || flag === "SILENCE_RATIO_INCREASE") ? "REGRESSION" :
        flags.length ? "REVIEW" : "NO_MATERIAL_CHANGE",
      deltas: { rmsDb: rmsDbDelta, silentFrameRatio: silentRatioIncrease,
        clippedFrames: clippedFrameIncrease, integratedLufs: integratedLufsDelta, truePeakDbtp: truePeakDelta },
      flags
    });
  }

  return {
    schema: "bad-d.audio-regression.v1",
    status: comparisons.some(item => item.status === "REGRESSION") ? "REGRESSION" :
      comparisons.length === 0 || comparisons.some(item => item.status === "REVIEW" || item.status === "INCOMPARABLE") ? "REVIEW" : "NO_MATERIAL_CHANGE",
    thresholds: limits,
    comparisons,
    note: "Reports are paired by input basename. Only compare runs where that basename represents the same source track/fixture and the same analysis conditions. Automated thresholds are triage signals; they do not establish perceptual improvement or replace human listening."
  };
}

if (require.main === module) {
  try {
    const [baselinePath, candidatePath, outputPath] = process.argv.slice(2);
    if (!baselinePath || !candidatePath) {
      throw new Error("Usage: node tools/compare-bench.cjs <baseline.json> <candidate.json> [output.json]");
    }
    const result = compareReports(
      JSON.parse(fs.readFileSync(baselinePath, "utf8")),
      JSON.parse(fs.readFileSync(candidatePath, "utf8"))
    );
    if (outputPath) fs.writeFileSync(outputPath, JSON.stringify(result, null, 2) + "\n");
    console.log(JSON.stringify(result, null, 2));
    if (result.status === "REGRESSION") process.exitCode = 1;
  } catch (error) {
    console.error(JSON.stringify({ status: "FAILED", error: error.message }, null, 2));
    process.exitCode = 2;
  }
}

module.exports = { compareReports, DEFAULT_THRESHOLDS };
