"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { benchmark, compareBpm, compareKey } = require("./detector-benchmark.cjs");

test("BPM benchmark identifies half-time estimates without hiding the relationship", () => {
  const result = compareBpm(120, 60);
  assert.equal(result.tempoRelation, "HALF_TIME_ESTIMATE");
  assert.equal(result.normalizedDetectedBpm, 120);
  assert.equal(result.absoluteErrorPercent, 0);
});

test("BPM benchmark measures real error after half/double-time normalization", () => {
  const result = compareBpm(120, 61);
  assert.equal(result.tempoRelation, "HALF_TIME_ESTIMATE");
  assert.ok(result.absoluteErrorPercent > 1 && result.absoluteErrorPercent < 2);
});

test("key benchmark recognises enharmonic equivalents and mode", () => {
  assert.equal(compareKey("C major", "B# major").status, "MATCH");
  assert.equal(compareKey("C major", "C minor").status, "MISMATCH");
  assert.equal(compareKey("F# minor", "Gb minor").status, "MATCH");
});

test("key benchmark leaves missing or unparseable annotations UNKNOWN", () => {
  assert.equal(compareKey("UNKNOWN", "C major").status, "UNKNOWN");
  assert.equal(compareKey("C", "C major").status, "UNKNOWN");
});

test("manifest benchmark requires a source hash and reports coverage", () => {
  const result = benchmark({
    schema: "bad-d.detector-benchmark.v1",
    tracks: [{
      trackId: "reference-001",
      sourceSha256: "a".repeat(64),
      reference: { bpm: 120, key: "C major" },
      candidate: { bpm: 60, key: "B# major", confidence: 0.9 }
    }]
  });
  assert.equal(result.status, "OBSERVED");
  assert.equal(result.totals.bpmScored, 1);
  assert.equal(result.summary.keyAccuracy, 1);
  assert.equal(result.summary.halfOrDoubleTimeCases, 1);
});
