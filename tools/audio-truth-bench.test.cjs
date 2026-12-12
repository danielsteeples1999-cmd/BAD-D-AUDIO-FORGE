"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { generatePack, writePcm16 } = require("./fixture-pack.cjs");
const { analyzeWav, readWav } = require("./wav-metrics.cjs");
const { checkTransition } = require("./transition-check.cjs");
const { evaluateReconstruction } = require("./stem-reconstruction.cjs");
const { compareReports } = require("./compare-bench.cjs");
const { probe } = require("./validator-probe.cjs");
const { runSoak } = require("./soak-bench.cjs");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "bad-d-audio-truth-"));
const fixtureDir = path.join(temp, "fixtures");
const fixtures = generatePack(fixtureDir);
const fixture = id => path.join(fixtureDir, id + ".wav");

test("fixture pack creates eight deterministic PCM WAV inputs", () => {
  assert.equal(fixtures.length, 8);
  for (const item of fixtures) {
    const result = analyzeWav(item.path);
    assert.equal(result.status, "PROVEN");
    assert.equal(result.file.sampleRate, 48000);
    assert.equal(result.file.channels, 2);
    assert.equal(result.file.bitsPerSample, 16);
  }
});

test("silence is measured as zero RMS and full silent-frame ratio", () => {
  const result = analyzeWav(fixture("silence"));
  assert.equal(result.overall.rms, 0);
  assert.equal(result.overall.silentFrameRatio, 1);
  assert.equal(result.overall.rmsDbfs, null);
});

test("clipping fixture exposes clipped frames and samples", () => {
  const result = analyzeWav(fixture("clipping"));
  assert.ok(result.overall.clippedFrames > 0);
  assert.ok(result.channels.every(channel => channel.clippedSamples > 0));
});

test("dropout fixture exposes a measurable silent interval", () => {
  const result = analyzeWav(fixture("dropout-middle"));
  assert.ok(result.overall.silentFrameRatio > 0.15);
});

test("stereo polarity fixture exposes negative channel correlation", () => {
  const result = analyzeWav(fixture("stereo-inverted"));
  assert.ok(result.overall.stereoCorrelation < -0.99);
});

test("DC offset fixture reports a non-zero mean", () => {
  const result = analyzeWav(fixture("dc-offset"));
  assert.ok(result.channels.every(channel => channel.dcOffset > 0.05));
});

test("truncated and non-WAV inputs fail closed", () => {
  assert.throws(() => readWav(Buffer.from("not audio")), error => error.code === "UNSUPPORTED_CONTAINER");
  assert.throws(() => readWav(Buffer.from("RIFF")), error => error.code === "UNSUPPORTED_CONTAINER");
});

test("transition seam probe reports numerical evidence without claiming quality", () => {
  const result = checkTransition(fixture("sine-440hz"), 1.5, 100);
  assert.equal(result.status, "PROVEN");
  assert.equal(result.humanListeningRequired, true);
  assert.ok(result.channels[0].seamStep >= 0);
});

test("stem sum evaluator measures reconstruction residual", () => {
  const source = path.join(temp, "source.wav");
  const left = path.join(temp, "left.wav");
  const right = path.join(temp, "right.wav");
  const sine = (frame, _channel, rate) => 0.2 * Math.sin(2 * Math.PI * 440 * frame / rate);
  writePcm16(source, sine);
  writePcm16(left, (frame, channel, rate) => sine(frame, channel, rate) * 0.5);
  writePcm16(right, (frame, channel, rate) => sine(frame, channel, rate) * 0.5);
  const result = evaluateReconstruction(source, [left, right]);
  assert.equal(result.status, "PROVEN");
  assert.ok(result.metrics.residualToSourceDb < -50);
});

test("regression comparator catches new clipping and silence", () => {
  const base = { results: [{ input: "song.wav", sampleMetrics: { overall: {
    rmsDbfs: -18, silentFrameRatio: 0, clippedFrames: 0
  } }, independentR128: { metrics: { integratedLufs: -18, truePeakDbtp: -1 } } }] };
  const candidate = { results: [{ input: "song.wav", sampleMetrics: { overall: {
    rmsDbfs: -20, silentFrameRatio: 0.02, clippedFrames: 4
  } }, independentR128: { metrics: { integratedLufs: -20, truePeakDbtp: 0 } } }] };
  const result = compareReports(base, candidate);
  assert.equal(result.status, "REGRESSION");
});

test("regression comparator fails closed on empty reports", () => {
  assert.throws(() => compareReports({ results: [] }, { results: [] }), /at least one result/);
});

test("sample analysis never labels sample peak as true peak or LUFS", () => {
  const result = analyzeWav(fixture("sine-440hz"));
  assert.match(result.measurement_scope, /not EBU R128 integrated loudness or true peak/);
  assert.equal(Object.hasOwn(result.overall, "truePeakDbtp"), false);
  assert.equal(Object.hasOwn(result.overall, "integratedLufs"), false);
});

test("validator probe distinguishes detected tools from unavailable tools", () => {
  const fakeSpawn = (command, args) => {
    if (command === process.execPath) return { status: 0, stdout: "v20.0.0", stderr: "" };
    if (command === "ffmpeg" && args[0] === "-version") return { status: 0, stdout: "ffmpeg version test", stderr: "" };
    if (command === "ffmpeg" && args.includes("-filters")) return { status: 0, stdout: " ... loudnorm ... ", stderr: "" };
    if (command === "pkg-config") return { status: 1, stdout: "", stderr: "not found" };
    if (command === "python3") return { status: 0, stdout: "no", stderr: "" };
    if (command === "visqol") return { status: 127, stdout: "", stderr: "not found" };
    if (command === "adb") return { status: 127, stdout: "", stderr: "not found" };
    return { status: 127, stdout: "", stderr: "not found" };
  };
  const result = probe(fakeSpawn);
  assert.equal(result.tools.ffmpeg.status, "AVAILABLE");
  assert.equal(result.tools.ffmpegLoudnorm.status, "AVAILABLE");
  assert.equal(result.tools.libebur128.status, "BLOCKED");
  assert.equal(result.tools.versa.status, "BLOCKED");
  assert.equal(result.tools.visqol.status, "BLOCKED");
  assert.equal(result.tools.androidAdb.status, "BLOCKED");
});

test("soak benchmark records repeatable timings, CPU and memory", () => {
  const result = runSoak(fixture("sine-440hz"), { runs: 3, warmup: 1 });
  assert.equal(result.status, "PROVEN");
  assert.equal(result.configuration.measuredRuns, 3);
  assert.equal(result.determinism.identicalAcrossRuns, true);
  assert.ok(result.performance.wallTimeMs.mean > 0);
  assert.ok(result.performance.peakRssBytes > 0);
});

test.after(() => fs.rmSync(temp, { recursive: true, force: true }));
