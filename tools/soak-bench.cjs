#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");
const { analyzeWav } = require("./wav-metrics.cjs");

function percentile(values, p) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return Number(sorted[index].toFixed(3));
}

function runSoak(filename, options = {}) {
  const runs = options.runs ?? 10;
  const warmup = options.warmup ?? 1;
  if (!Number.isInteger(runs) || runs < 1 || runs > 1000) throw new Error("runs must be an integer from 1 to 1000.");
  if (!Number.isInteger(warmup) || warmup < 0 || warmup > 50) throw new Error("warmup must be an integer from 0 to 50.");
  if (!fs.existsSync(filename)) throw new Error("Input file does not exist.");

  for (let i = 0; i < warmup; i++) analyzeWav(filename);
  const durationsMs = [];
  const cpuUserMs = [];
  const cpuSystemMs = [];
  let peakRssBytes = process.memoryUsage().rss;
  let sourceHash = null;
  let stableMetricsHash = null;

  for (let i = 0; i < runs; i++) {
    const beforeUsage = process.resourceUsage();
    const start = process.hrtime.bigint();
    const result = analyzeWav(filename);
    const elapsed = Number(process.hrtime.bigint() - start) / 1e6;
    const afterUsage = process.resourceUsage();
    const memory = process.memoryUsage();
    durationsMs.push(elapsed);
    cpuUserMs.push((afterUsage.userCPUTime - beforeUsage.userCPUTime) / 1000);
    cpuSystemMs.push((afterUsage.systemCPUTime - beforeUsage.systemCPUTime) / 1000);
    peakRssBytes = Math.max(peakRssBytes, memory.rss);
    if (sourceHash && sourceHash !== result.file.sha256) throw new Error("Input hash changed during soak run.");
    sourceHash = result.file.sha256;
    const metricsHash = crypto.createHash("sha256").update(JSON.stringify(result)).digest("hex");
    if (stableMetricsHash && stableMetricsHash !== metricsHash) throw new Error("Measurement output changed between identical runs.");
    stableMetricsHash = metricsHash;
  }

  const mean = values => Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(3));
  return {
    schema: "bad-d.audio-soak.v1",
    status: "PROVEN",
    scope: "repeated WAV parser/measurement process only; does not measure BAD-D UI, playback engine, GPU or external FFmpeg child resource usage",
    input: { file: filename, sha256: sourceHash },
    configuration: { warmupRuns: warmup, measuredRuns: runs },
    performance: {
      wallTimeMs: {
        min: Number(Math.min(...durationsMs).toFixed(3)),
        mean: mean(durationsMs),
        median: percentile(durationsMs, 0.5),
        p95: percentile(durationsMs, 0.95),
        max: Number(Math.max(...durationsMs).toFixed(3))
      },
      cpuUserMsTotal: Number(cpuUserMs.reduce((sum, value) => sum + value, 0).toFixed(3)),
      cpuSystemMsTotal: Number(cpuSystemMs.reduce((sum, value) => sum + value, 0).toFixed(3)),
      peakRssBytes,
      peakRssMiB: Number((peakRssBytes / 1048576).toFixed(3))
    },
    determinism: { outputHash: stableMetricsHash, identicalAcrossRuns: true }
  };
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const filename = args[0];
    const value = flag => {
      const index = args.indexOf(flag);
      return index < 0 ? undefined : Number(args[index + 1]);
    };
    const outIndex = args.indexOf("--out");
    const report = runSoak(filename, { runs: value("--runs"), warmup: value("--warmup") });
    if (outIndex >= 0) fs.writeFileSync(args[outIndex + 1], JSON.stringify(report, null, 2) + "\n");
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    console.error(JSON.stringify({ status: "FAILED", error: error.message }, null, 2));
    process.exitCode = 1;
  }
}

module.exports = { runSoak };
