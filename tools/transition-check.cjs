#!/usr/bin/env node
"use strict";

const { readWav, dbfs } = require("./wav-metrics.cjs");

function checkTransition(filename, seamSeconds, windowMs = 100) {
  if (!Number.isFinite(seamSeconds) || seamSeconds <= 0) throw new Error("--at must be a positive number of seconds.");
  const wav = readWav(filename);
  const { channels, sampleRate } = wav.format;
  const seam = Math.round(seamSeconds * sampleRate);
  if (seam < 1 || seam >= wav.frameCount) throw new Error("Seam time falls outside the audio file.");
  const radius = Math.max(1, Math.round(sampleRate * windowMs / 1000));
  const start = Math.max(0, seam - radius);
  const end = Math.min(wav.frameCount, seam + radius);
  const perChannel = [];

  for (let channel = 0; channel < channels; channel++) {
    let preSquares = 0, postSquares = 0, maxPre = 0, maxPost = 0;
    for (let frame = start; frame < seam; frame++) {
      const value = wav.samples[frame * channels + channel];
      preSquares += value * value;
      maxPre = Math.max(maxPre, Math.abs(value));
    }
    for (let frame = seam; frame < end; frame++) {
      const value = wav.samples[frame * channels + channel];
      postSquares += value * value;
      maxPost = Math.max(maxPost, Math.abs(value));
    }
    const preCount = seam - start, postCount = end - seam;
    const preRms = Math.sqrt(preSquares / preCount);
    const postRms = Math.sqrt(postSquares / postCount);
    const before = wav.samples[(seam - 1) * channels + channel];
    const after = wav.samples[seam * channels + channel];
    perChannel.push({
      channel: channel + 1,
      seamStep: Number(Math.abs(after - before).toFixed(9)),
      seamStepDbfs: dbfs(Math.abs(after - before)),
      preWindowRmsDbfs: dbfs(preRms),
      postWindowRmsDbfs: dbfs(postRms),
      preWindowPeak: Number(maxPre.toFixed(9)),
      postWindowPeak: Number(maxPost.toFixed(9))
    });
  }

  return {
    status: "PROVEN",
    test: "AUDIO-TRANSITION-SEAM-001",
    scope: "numerical seam and local-energy inspection; not a perceptual quality score",
    input: filename,
    inputSha256: wav.sha256,
    seamSeconds,
    windowMs,
    channels: perChannel,
    flags: {
      largeSampleStep: perChannel.some(item => item.seamStep > 0.25),
      lowEnergyAdjacentWindow: perChannel.some(item =>
        (item.preWindowRmsDbfs === null || item.preWindowRmsDbfs < -60) ||
        (item.postWindowRmsDbfs === null || item.postWindowRmsDbfs < -60))
    },
    humanListeningRequired: true
  };
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const filename = args[0];
    const atIndex = args.indexOf("--at");
    if (!filename || atIndex < 0 || !args[atIndex + 1]) {
      throw new Error("Usage: node tools/transition-check.cjs <transition.wav> --at <seam-seconds> [--window-ms 100]");
    }
    const windowIndex = args.indexOf("--window-ms");
    const windowMs = windowIndex >= 0 ? Number(args[windowIndex + 1]) : 100;
    console.log(JSON.stringify(checkTransition(filename, Number(args[atIndex + 1]), windowMs), null, 2));
  } catch (error) {
    console.error(JSON.stringify({ status: "FAILED", error: error.message, code: error.code || "ERROR" }, null, 2));
    process.exitCode = 1;
  }
}

module.exports = { checkTransition };
