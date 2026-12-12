#!/usr/bin/env node
"use strict";

const cp = require("node:child_process");

function run(command, args, spawn = cp.spawnSync) {
  const result = spawn(command, args, { encoding: "utf8", timeout: 15000, maxBuffer: 2 * 1024 * 1024 });
  return {
    available: !result.error && result.status === 0,
    output: result.error ? (result.error.code || result.error.message) : (result.stdout || result.stderr || "").trim(),
    exitCode: result.status
  };
}

function probe(spawn = cp.spawnSync) {
  const tools = {};

  const node = run(process.execPath, ["--version"], spawn);
  tools.node = { status: node.available ? "AVAILABLE" : "BLOCKED", version: node.output };

  const ffmpeg = run("ffmpeg", ["-version"], spawn);
  tools.ffmpeg = { status: ffmpeg.available ? "AVAILABLE" : "BLOCKED", version: ffmpeg.available ? ffmpeg.output.split(/\r?\n/)[0] : null, reason: ffmpeg.available ? null : ffmpeg.output };

  if (ffmpeg.available) {
    const filters = run("ffmpeg", ["-hide_banner", "-filters"], spawn);
    const hasLoudnorm = filters.available && /loudnorm/.test(filters.output);
    tools.ffmpegLoudnorm = { status: hasLoudnorm ? "AVAILABLE" : "BLOCKED", reason: hasLoudnorm ? null : "loudnorm_filter_not_found" };
  } else {
    tools.ffmpegLoudnorm = { status: "BLOCKED", reason: "ffmpeg_unavailable" };
  }

  const pkg = run("pkg-config", ["--modversion", "libebur128"], spawn);
  tools.libebur128 = { status: pkg.available ? "AVAILABLE" : "BLOCKED", version: pkg.available ? pkg.output : null, reason: pkg.available ? null : pkg.output };

  const python = run("python3", ["-c", "import importlib.util; print('yes' if importlib.util.find_spec('versa') else 'no')"], spawn);
  tools.versa = { status: python.available && python.output === "yes" ? "AVAILABLE" : "BLOCKED", reason: python.available && python.output === "yes" ? null : "python3_or_versa_module_unavailable" };

  const visqol = run("visqol", ["--help"], spawn);
  tools.visqol = { status: visqol.available || visqol.exitCode === 1 && /usage|visqol/i.test(visqol.output) ? "AVAILABLE" : "BLOCKED", reason: visqol.available ? null : visqol.output };

  const adb = run("adb", ["version"], spawn);
  tools.androidAdb = { status: adb.available ? "AVAILABLE" : "BLOCKED", version: adb.available ? adb.output.split(/\r?\n/)[0] : null, reason: adb.available ? null : adb.output };

  return {
    schema: "bad-d.validator-capabilities.v1",
    status: "OBSERVED",
    scope: "local executable/module presence only; AVAILABLE does not mean integration or validation has passed",
    tools,
    interpretation: {
      AVAILABLE: "The executable or module was detected.",
      BLOCKED: "Not detected or the capability check failed.",
      IMPLEMENTED: "Not inferred by this probe.",
      VERIFIED: "Not inferred by this probe."
    }
  };
}

if (require.main === module) console.log(JSON.stringify(probe(), null, 2));

module.exports = { probe };
