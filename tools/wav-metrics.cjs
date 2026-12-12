#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");

function fail(code, message, extra = {}) {
  const error = new Error(message);
  error.code = code;
  Object.assign(error, extra);
  throw error;
}

function readWav(input) {
  const buffer = Buffer.isBuffer(input) ? input : fs.readFileSync(input);
  if (buffer.length < 12 || buffer.toString("ascii", 0, 4) !== "RIFF" ||
      buffer.toString("ascii", 8, 12) !== "WAVE") {
    fail("UNSUPPORTED_CONTAINER", "Expected a RIFF/WAVE file.");
  }

  const declaredEnd = buffer.readUInt32LE(4) + 8;
  if (declaredEnd > buffer.length || declaredEnd < 12) {
    fail("TRUNCATED_RIFF", "RIFF size exceeds available bytes.");
  }

  let offset = 12;
  let format = null;
  let dataStart = -1;
  let dataBytes = 0;

  while (offset + 8 <= declaredEnd) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = start + size;
    const next = end + (size & 1);
    if (end > declaredEnd || next > declaredEnd) {
      fail("TRUNCATED_CHUNK", "A WAV chunk extends beyond the RIFF boundary.", { chunk: id });
    }

    if (id === "fmt ") {
      if (size < 16) fail("INVALID_FORMAT", "WAV fmt chunk is shorter than 16 bytes.");
      format = {
        encoding: buffer.readUInt16LE(start),
        channels: buffer.readUInt16LE(start + 2),
        sampleRate: buffer.readUInt32LE(start + 4),
        byteRate: buffer.readUInt32LE(start + 8),
        blockAlign: buffer.readUInt16LE(start + 12),
        bitsPerSample: buffer.readUInt16LE(start + 14)
      };
      if (format.encoding === 0xfffe && size >= 40) {
        format.encoding = buffer.readUInt16LE(start + 24);
      }
    }
    if (id === "data") {
      if (dataStart < 0) dataStart = start;
      dataBytes += size;
    }
    offset = next;
  }

  if (offset !== declaredEnd) fail("TRUNCATED_CHUNK_HEADER", "Incomplete WAV chunk header.");
  if (!format || dataStart < 0) fail("MISSING_WAV_DATA", "WAV format or data chunk is missing.");
  if (![1, 3].includes(format.encoding)) fail("UNSUPPORTED_ENCODING", "Only PCM and IEEE float WAV are supported.");
  if (!Number.isInteger(format.channels) || format.channels < 1 || format.channels > 8 ||
      !format.sampleRate || !format.blockAlign) fail("INVALID_FORMAT", "Invalid WAV channel/rate/alignment values.");
  if (![8, 16, 24, 32].includes(format.bitsPerSample) ||
      (format.encoding === 3 && format.bitsPerSample !== 32)) {
    fail("UNSUPPORTED_SAMPLE_FORMAT", "Supported formats: PCM 8/16/24/32-bit and float32.");
  }

  const bytesPerSample = format.bitsPerSample / 8;
  if (format.blockAlign !== bytesPerSample * format.channels) {
    fail("INVALID_BLOCK_ALIGN", "WAV block alignment does not match channel/sample format.");
  }
  if (dataBytes === 0 || dataBytes % format.blockAlign !== 0) {
    fail("INVALID_DATA_LENGTH", "WAV data is empty or ends mid-frame.");
  }

  const frameCount = dataBytes / format.blockAlign;
  const samples = new Float64Array(frameCount * format.channels);
  let cursor = dataStart;
  for (let i = 0; i < samples.length; i++) {
    let value;
    if (format.encoding === 3) {
      value = buffer.readFloatLE(cursor);
    } else if (format.bitsPerSample === 8) {
      value = (buffer.readUInt8(cursor) - 128) / 128;
    } else if (format.bitsPerSample === 16) {
      value = buffer.readInt16LE(cursor) / 32768;
    } else if (format.bitsPerSample === 24) {
      let raw = buffer[cursor] | (buffer[cursor + 1] << 8) | (buffer[cursor + 2] << 16);
      if (raw & 0x800000) raw -= 0x1000000;
      value = raw / 8388608;
    } else {
      value = buffer.readInt32LE(cursor) / 2147483648;
    }
    if (!Number.isFinite(value)) fail("NON_FINITE_SAMPLE", "WAV contains a non-finite sample.");
    samples[i] = value;
    cursor += bytesPerSample;
  }

  return {
    format,
    frameCount,
    durationSeconds: frameCount / format.sampleRate,
    samples,
    sha256: crypto.createHash("sha256").update(buffer.subarray(0, declaredEnd)).digest("hex"),
    bytes: declaredEnd
  };
}

function dbfs(value) {
  return value <= 0 ? null : 20 * Math.log10(value);
}

function analyzeWav(input, options = {}) {
  const wav = readWav(input);
  const { channels } = wav.format;
  const channelStats = Array.from({ length: channels }, () => ({
    sumSquares: 0, peak: 0, dcSum: 0, zeroCrossings: 0, clippedSamples: 0
  }));
  let silentFrames = 0;
  let clippedFrames = 0;
  let previous = new Array(channels).fill(0);
  const silenceThreshold = options.silenceThreshold ?? 0.0000316228; // -90 dBFS
  const clipThreshold = options.clipThreshold ?? 0.999;

  for (let frame = 0; frame < wav.frameCount; frame++) {
    let framePeak = 0;
    for (let channel = 0; channel < channels; channel++) {
      const sample = wav.samples[frame * channels + channel];
      const abs = Math.abs(sample);
      const stat = channelStats[channel];
      stat.sumSquares += sample * sample;
      stat.dcSum += sample;
      if (abs > stat.peak) stat.peak = abs;
      if (abs >= clipThreshold) stat.clippedSamples++;
      if (frame > 0 && ((sample >= 0 && previous[channel] < 0) || (sample < 0 && previous[channel] >= 0))) {
        stat.zeroCrossings++;
      }
      previous[channel] = sample;
      if (abs > framePeak) framePeak = abs;
    }
    if (framePeak <= silenceThreshold) silentFrames++;
    if (framePeak >= clipThreshold) clippedFrames++;
  }

  const channelResults = channelStats.map((stat, channel) => {
    const rms = Math.sqrt(stat.sumSquares / wav.frameCount);
    return {
      channel: channel + 1,
      rms: Number(rms.toFixed(9)),
      rmsDbfs: dbfs(rms),
      samplePeak: Number(stat.peak.toFixed(9)),
      samplePeakDbfs: dbfs(stat.peak),
      dcOffset: Number((stat.dcSum / wav.frameCount).toFixed(9)),
      zeroCrossings: stat.zeroCrossings,
      clippedSamples: stat.clippedSamples
    };
  });

  let correlation = null;
  if (channels === 2) {
    let sumL = 0, sumR = 0, sumLL = 0, sumRR = 0, sumLR = 0;
    for (let frame = 0; frame < wav.frameCount; frame++) {
      const left = wav.samples[frame * 2], right = wav.samples[frame * 2 + 1];
      sumL += left; sumR += right; sumLL += left * left; sumRR += right * right; sumLR += left * right;
    }
    const n = wav.frameCount;
    const cov = sumLR - (sumL * sumR / n);
    const varL = sumLL - (sumL * sumL / n);
    const varR = sumRR - (sumR * sumR / n);
    correlation = varL > 0 && varR > 0 ? Number((cov / Math.sqrt(varL * varR)).toFixed(6)) : null;
  }

  const totalSamples = wav.frameCount * channels;
  const rmsAll = Math.sqrt(wav.samples.reduce((sum, value) => sum + value * value, 0) / totalSamples);
  const peakAll = channelResults.reduce((peak, item) => Math.max(peak, item.samplePeak), 0);

  return {
    status: "PROVEN",
    measurement_scope: "decoded PCM sample statistics; not EBU R128 integrated loudness or true peak",
    file: {
      bytes: wav.bytes,
      sha256: wav.sha256,
      durationSeconds: Number(wav.durationSeconds.toFixed(6)),
      sampleRate: wav.format.sampleRate,
      channels,
      encoding: wav.format.encoding === 1 ? "PCM" : "IEEE_FLOAT",
      bitsPerSample: wav.format.bitsPerSample,
      frames: wav.frameCount
    },
    overall: {
      rms: Number(rmsAll.toFixed(9)),
      rmsDbfs: dbfs(rmsAll),
      samplePeak: Number(peakAll.toFixed(9)),
      samplePeakDbfs: dbfs(peakAll),
      clippedFrames,
      clippedFrameRatio: Number((clippedFrames / wav.frameCount).toFixed(9)),
      silentFrames,
      silentFrameRatio: Number((silentFrames / wav.frameCount).toFixed(9)),
      stereoCorrelation: correlation
    },
    channels: channelResults
  };
}

if (require.main === module) {
  try {
    const input = process.argv[2];
    if (!input) throw new Error("Usage: node tools/wav-metrics.cjs <file.wav>");
    console.log(JSON.stringify(analyzeWav(input), null, 2));
  } catch (error) {
    console.error(JSON.stringify({ status: "FAILED", code: error.code || "ERROR", error: error.message }, null, 2));
    process.exitCode = 1;
  }
}

module.exports = { readWav, analyzeWav, dbfs };
