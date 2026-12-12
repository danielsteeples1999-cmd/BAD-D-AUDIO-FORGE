#!/usr/bin/env node
"use strict";

const fs = require("node:fs");

const PITCH_CLASS = {
  C: 0, "B#": 0, "Dbb": 0,
  "C#": 1, Db: 1,
  D: 2, "C##": 2, Ebb: 2,
  "D#": 3, Eb: 3,
  E: 4, Fb: 4, "D##": 4,
  F: 5, "E#": 5, Gbb: 5,
  "F#": 6, Gb: 6,
  G: 7, "F##": 7, Abb: 7,
  "G#": 8, Ab: 8,
  A: 9, "G##": 9, Bbb: 9,
  "A#": 10, Bb: 10,
  B: 11, Cb: 11, "A##": 11
};

function parseKey(value) {
  if (typeof value !== "string") return null;
  const match = value.trim().match(/^([A-G](?:#|b)?)(?:\s*(major|maj|minor|min|m))?$/i);
  if (!match) return null;
  const root = match[1][0].toUpperCase() + match[1].slice(1);
  const modeText = (match[2] || "").toLowerCase();
  const mode = ["minor", "min", "m"].includes(modeText) ? "minor" :
    ["major", "maj"].includes(modeText) ? "major" : null;
  const pitchClass = PITCH_CLASS[root];
  return pitchClass === undefined ? null : { pitchClass, mode };
}

function compareBpm(reference, candidate) {
  if (!(Number.isFinite(reference) && reference > 0 && Number.isFinite(candidate) && candidate > 0)) return null;
  const options = [
    { value: candidate, relation: "DIRECT" },
    { value: candidate * 2, relation: "HALF_TIME_ESTIMATE" },
    { value: candidate / 2, relation: "DOUBLE_TIME_ESTIMATE" }
  ];
  options.sort((a, b) => Math.abs(a.value - reference) - Math.abs(b.value - reference));
  const selected = options[0];
  const absoluteError = Math.abs(selected.value - reference);
  return {
    referenceBpm: reference,
    detectedBpm: candidate,
    normalizedDetectedBpm: Number(selected.value.toFixed(4)),
    tempoRelation: selected.relation,
    absoluteErrorBpm: Number(absoluteError.toFixed(4)),
    absoluteErrorPercent: Number((absoluteError / reference * 100).toFixed(4))
  };
}

function compareKey(reference, candidate) {
  const ref = parseKey(reference);
  const detected = parseKey(candidate);
  if (!ref || !detected || ref.mode === null || detected.mode === null) {
    return { status: "UNKNOWN", reason: "key_or_mode_missing_or_unparseable" };
  }
  return {
    status: ref.pitchClass === detected.pitchClass && ref.mode === detected.mode ? "MATCH" : "MISMATCH",
    referenceKey: reference,
    detectedKey: candidate,
    pitchClassMatch: ref.pitchClass === detected.pitchClass,
    modeMatch: ref.mode === detected.mode
  };
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function benchmark(manifest) {
  if (!manifest || manifest.schema !== "bad-d.detector-benchmark.v1" || !Array.isArray(manifest.tracks)) {
    throw new Error("Manifest must use schema bad-d.detector-benchmark.v1 and contain tracks[].");
  }
  const results = manifest.tracks.map(track => {
    if (!track.trackId || !/^[a-f0-9]{64}$/i.test(track.sourceSha256 || "")) {
      throw new Error("Every track requires trackId and a 64-character sourceSha256.");
    }
    const reference = track.reference || {};
    const candidate = track.candidate || {};
    const bpm = compareBpm(Number(reference.bpm), Number(candidate.bpm));
    const key = compareKey(reference.key, candidate.key);
    return {
      trackId: track.trackId,
      sourceSha256: track.sourceSha256.toLowerCase(),
      status: bpm ? "OBSERVED" : "UNKNOWN",
      bpm,
      key,
      confidence: Number.isFinite(candidate.confidence) ? candidate.confidence : null
    };
  });

  const bpmRows = results.filter(item => item.bpm);
  const keyRows = results.filter(item => item.key.status !== "UNKNOWN");
  const errors = bpmRows.map(item => item.bpm.absoluteErrorPercent);
  const keyMatches = keyRows.filter(item => item.key.status === "MATCH").length;
  const countWithin = limit => errors.filter(value => value <= limit).length;
  return {
    schema: "bad-d.detector-benchmark-result.v1",
    status: "OBSERVED",
    scope: "compares supplied detector exports with supplied human/reference annotations; does not run the detector itself",
    totals: { tracks: results.length, bpmScored: bpmRows.length, keyScored: keyRows.length },
    summary: {
      medianAbsoluteBpmErrorPercent: median(errors),
      bpmWithin1Percent: countWithin(1),
      bpmWithin2Percent: countWithin(2),
      bpmWithin5Percent: countWithin(5),
      keyExactMatches: keyMatches,
      keyAccuracy: keyRows.length ? Number((keyMatches / keyRows.length).toFixed(4)) : null,
      keyUnknown: results.length - keyRows.length,
      halfOrDoubleTimeCases: bpmRows.filter(item => item.bpm.tempoRelation !== "DIRECT").length
    },
    results
  };
}

if (require.main === module) {
  try {
    const input = process.argv[2];
    if (!input) throw new Error("Usage: node tools/detector-benchmark.cjs <manifest.json> [output.json]");
    const result = benchmark(JSON.parse(fs.readFileSync(input, "utf8")));
    if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(result, null, 2) + "\n");
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(JSON.stringify({ status: "FAILED", error: error.message }, null, 2));
    process.exitCode = 1;
  }
}

module.exports = { benchmark, compareBpm, compareKey, parseKey };
