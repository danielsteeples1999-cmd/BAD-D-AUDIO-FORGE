#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const DEFAULT_RATE = 48000;
const DEFAULT_SECONDS = 3;

function writePcm16(filename, render, options = {}) {
  const sampleRate = options.sampleRate || DEFAULT_RATE;
  const channels = options.channels || 2;
  const frames = Math.round(sampleRate * (options.seconds || DEFAULT_SECONDS));
  const dataBytes = frames * channels * 2;
  const out = Buffer.alloc(44 + dataBytes);
  out.write("RIFF", 0, "ascii");
  out.writeUInt32LE(36 + dataBytes, 4);
  out.write("WAVEfmt ", 8, "ascii");
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(channels, 22);
  out.writeUInt32LE(sampleRate, 24);
  out.writeUInt32LE(sampleRate * channels * 2, 28);
  out.writeUInt16LE(channels * 2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36, "ascii");
  out.writeUInt32LE(dataBytes, 40);

  let offset = 44;
  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < channels; channel++) {
      const value = Math.max(-1, Math.min(1, render(frame, channel, sampleRate, frames)));
      const pcm = Math.round(value * (value < 0 ? 32768 : 32767));
      out.writeInt16LE(pcm, offset);
      offset += 2;
    }
  }
  fs.mkdirSync(path.dirname(filename), { recursive: true });
  fs.writeFileSync(filename, out);
  return { path: filename, bytes: out.length, sampleRate, channels, durationSeconds: frames / sampleRate };
}

function generatePack(directory, options = {}) {
  const rate = options.sampleRate || DEFAULT_RATE;
  const seconds = options.seconds || DEFAULT_SECONDS;
  const tone = (hz, amplitude = 0.25, phase = 0) =>
    (frame, _channel, sampleRate) => amplitude * Math.sin(2 * Math.PI * hz * frame / sampleRate + phase);

  const fixtures = [
    ["sine-440hz", tone(440)],
    ["silence", () => 0],
    ["clipping", tone(1000, 1.15)],
    ["dropout-middle", (frame, channel, sampleRate) => {
      const t = frame / sampleRate;
      return t > seconds * 0.4 && t < seconds * 0.6 ? 0 : tone(440, 0.3)(frame, channel, sampleRate);
    }],
    ["stereo-inverted", (frame, channel, sampleRate) => tone(440, 0.25)(frame, channel, sampleRate) * (channel === 0 ? 1 : -1)],
    ["dc-offset", (frame, channel, sampleRate) => 0.1 + tone(220, 0.1)(frame, channel, sampleRate)],
    ["impulse", (frame) => frame === Math.floor(rate * 0.5) ? 0.8 : 0],
    ["two-tone", (frame, _channel, sampleRate) =>
      0.16 * Math.sin(2 * Math.PI * 220 * frame / sampleRate) +
      0.12 * Math.sin(2 * Math.PI * 1760 * frame / sampleRate)]
  ];

  return fixtures.map(([id, render]) => ({
    fixtureId: id,
    ...writePcm16(path.join(directory, id + ".wav"), render, { sampleRate: rate, seconds })
  }));
}

if (require.main === module) {
  const directory = process.argv[2] || "artifacts/fixtures";
  const fixtures = generatePack(directory);
  console.log(JSON.stringify({
    status: "PROVEN",
    generator: "BAD-D-FIXTURE-PACK-001",
    fixtures
  }, null, 2));
}

module.exports = { generatePack, writePcm16 };
