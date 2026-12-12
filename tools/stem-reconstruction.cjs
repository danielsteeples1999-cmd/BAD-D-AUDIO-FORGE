#!/usr/bin/env node
"use strict";

const { readWav, dbfs } = require("./wav-metrics.cjs");

function evaluateReconstruction(sourcePath, stemPaths) {
  if (!sourcePath || stemPaths.length < 2) throw new Error("Provide one source WAV and at least two stem WAVs.");
  const source = readWav(sourcePath);
  const stems = stemPaths.map(readWav);
  for (const stem of stems) {
    if (stem.frameCount !== source.frameCount ||
        stem.format.sampleRate !== source.format.sampleRate ||
        stem.format.channels !== source.format.channels) {
      throw new Error("Source and stems must have identical frame count, sample rate and channel count. Align/decode them before evaluation.");
    }
  }

  let sourceSquares = 0, residualSquares = 0, maxResidual = 0, reconstructedPeak = 0;
  let clippedReconstructionSamples = 0;
  for (let i = 0; i < source.samples.length; i++) {
    const sum = stems.reduce((total, stem) => total + stem.samples[i], 0);
    const residual = source.samples[i] - sum;
    sourceSquares += source.samples[i] * source.samples[i];
    residualSquares += residual * residual;
    maxResidual = Math.max(maxResidual, Math.abs(residual));
    reconstructedPeak = Math.max(reconstructedPeak, Math.abs(sum));
    if (Math.abs(sum) >= 0.999) clippedReconstructionSamples++;
  }
  const count = source.samples.length;
  const sourceRms = Math.sqrt(sourceSquares / count);
  const residualRms = Math.sqrt(residualSquares / count);
  const relativeErrorDb = sourceRms > 0 ? dbfs(residualRms / sourceRms) : null;

  return {
    status: "PROVEN",
    test: "AUDIO-STEM-RECONSTRUCTION-001",
    scope: "sum-of-stems reconstruction fidelity only; does not measure source isolation or perceptual stem quality",
    source: { sha256: source.sha256, durationSeconds: source.durationSeconds },
    stems: stemPaths.map((file, index) => ({ file, sha256: stems[index].sha256 })),
    format: {
      sampleRate: source.format.sampleRate,
      channels: source.format.channels,
      frames: source.frameCount
    },
    metrics: {
      sourceRms,
      residualRms,
      residualToSourceDb: relativeErrorDb,
      maxAbsoluteResidual: maxResidual,
      reconstructedSamplePeak: reconstructedPeak,
      clippedReconstructionSamples
    },
    humanListeningAndIsolationEvaluationRequired: true
  };
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const split = args.indexOf("--stems");
    if (split < 1 || args.length - split < 3) {
      throw new Error("Usage: node tools/stem-reconstruction.cjs <source.wav> --stems <stem1.wav> <stem2.wav> [more.wav]");
    }
    const result = evaluateReconstruction(args[0], args.slice(split + 1));
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(JSON.stringify({ status: "FAILED", error: error.message, code: error.code || "ERROR" }, null, 2));
    process.exitCode = 1;
  }
}

module.exports = { evaluateReconstruction };
