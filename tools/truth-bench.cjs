#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const cp = require("node:child_process");
const path = require("node:path");
const { analyzeWav } = require("./wav-metrics.cjs");

function findJson(stderr) {
  const matches = stderr.match(/\{\s*"input_i"\s*:[\s\S]*?\}/g);
  if (!matches || !matches.length) return null;
  for (const candidate of matches.reverse()) {
    try { return JSON.parse(candidate); } catch { /* try the next JSON block */ }
  }
  return null;
}

function getFfmpegVersion(binary) {
  const result = cp.spawnSync(binary, ["-version"], { encoding: "utf8", timeout: 10000 });
  if (result.error || result.status !== 0) return null;
  return (result.stdout || "").split(/\r?\n/)[0] || "unknown";
}

function measureR128(filename, binary = "ffmpeg") {
  const version = getFfmpegVersion(binary);
  if (!version) return { status: "BLOCKED", reason: "ffmpeg_unavailable", tool: binary };

  const args = [
    "-hide_banner", "-nostats", "-i", filename,
    "-af", "loudnorm=I=-23:TP=-2:LRA=7:print_format=json",
    "-f", "null", "-"
  ];
  const result = cp.spawnSync(binary, args, {
    encoding: "utf8",
    timeout: 120000,
    maxBuffer: 8 * 1024 * 1024
  });
  if (result.error) {
    return { status: "BLOCKED", reason: result.error.code || result.error.message, tool: binary, version };
  }
  const parsed = findJson(result.stderr || "");
  if (result.status !== 0 || !parsed) {
    return {
      status: "FAILED",
      reason: "ffmpeg_loudnorm_measurement_failed",
      exitCode: result.status,
      stderrTail: (result.stderr || "").slice(-2000),
      tool: binary,
      version
    };
  }

  const number = (key) => {
    const value = Number(parsed[key]);
    return Number.isFinite(value) ? value : null;
  };
  const metrics = {
    integratedLufs: number("input_i"),
    truePeakDbtp: number("input_tp"),
    loudnessRangeLu: number("input_lra"),
    relativeThresholdLufs: number("input_thresh"),
    targetOffsetLufs: number("target_offset")
  };
  const digitalSilence = /^-inf$/i.test(String(parsed.input_i)) && /^-inf$/i.test(String(parsed.input_tp));
  if ((!digitalSilence && metrics.integratedLufs === null) ||
      (!digitalSilence && metrics.truePeakDbtp === null) ||
      metrics.loudnessRangeLu === null) {
    return { status: "FAILED", reason: "incomplete_loudnorm_result", raw: parsed, tool: binary, version };
  }
  return {
    status: "PROVEN",
    method: "FFmpeg loudnorm analysis pass (EBU R128 / ITU-R BS.1770 implementation)",
    tool: "ffmpeg",
    version,
    digitalSilence,
    metrics
  };
}

function run(files, options = {}) {
  if (!files.length) throw new Error("Usage: node tools/truth-bench.cjs <file.wav> [more.wav] [--out report.json]");
  const results = files.map(filename => {
    const resolved = path.resolve(filename);
    if (!fs.existsSync(resolved)) {
      return { status: "BLOCKED", input: filename, reason: "file_not_found" };
    }
    try {
      const sampleMetrics = analyzeWav(resolved);
      const r128 = measureR128(resolved, options.ffmpeg || "ffmpeg");
      return {
        status: r128.status === "PROVEN" ? "PROVEN" : "PARTIAL",
        input: path.relative(process.cwd(), resolved),
        sampleMetrics,
        independentR128: r128
      };
    } catch (error) {
      return {
        status: "FAILED",
        input: filename,
        error: { code: error.code || "ERROR", message: error.message }
      };
    }
  });

  const report = {
    schema: "bad-d.audio-truth-bench.v1",
    jobId: "AUDIO-TRUTH-001",
    createdAt: new Date().toISOString(),
    status: results.every(item => item.status === "PROVEN") ? "PROVEN" :
      results.some(item => item.status === "PROVEN" || item.status === "PARTIAL") ? "PARTIAL" : "FAILED",
    evidenceRules: {
      PROVEN: "The named measurement completed and its raw inputs are recorded.",
      PARTIAL: "PCM sample statistics completed but independent EBU R128 measurement did not.",
      BLOCKED: "A required input or external tool was unavailable.",
      FAILED: "The input was invalid or the measurement process failed."
    },
    results
  };
  if (options.out) {
    const target = path.resolve(options.out);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify(report, null, 2) + "\n");
  }
  return report;
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const files = [];
    let out = null;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === "--out") out = args[++i];
      else files.push(args[i]);
    }
    const report = run(files, { out });
    console.log(JSON.stringify(report, null, 2));
    if (report.status === "FAILED") process.exitCode = 1;
    if (report.status === "PARTIAL") process.exitCode = 2;
  } catch (error) {
    console.error(JSON.stringify({ status: "FAILED", error: error.message }, null, 2));
    process.exitCode = 1;
  }
}

module.exports = { run, measureR128 };
