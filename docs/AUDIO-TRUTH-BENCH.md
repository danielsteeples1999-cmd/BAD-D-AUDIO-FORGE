# BAD-D Audio Truth Bench v0.1

## Purpose

Create repeatable, independent evidence for audio behaviour before any result is proposed for BAD-D production. This repository is a public laboratory. Never commit private music, credentials, personal data, production exports or production source.

## What is implemented

- Deterministic PCM WAV fixture pack: sine, silence, clipping, dropout, inverted stereo, DC offset, impulse and two-tone.
- PCM WAV parser and sample-domain measurements: RMS, dBFS, sample peak, DC offset, zero crossings, clipped samples/frames, silent-frame ratio and stereo correlation.
- Optional FFmpeg \`loudnorm\` analysis pass for EBU R128 / BS.1770 integrated loudness, true peak and loudness range.
- Transition seam inspection around a supplied timestamp.
- Stem sum-reconstruction residual measurement.
- Baseline/candidate report comparison with explicit review thresholds.
- Repeated parser/measurement soak with wall time, CPU time, process RSS and deterministic output hash.
- Node test suite for the deterministic fixtures and fail-closed inputs.

## Run

Requires Node.js 18 or newer. FFmpeg is strongly recommended for independent R128 measurements.

\`\`\`bash
npm test
node tools/fixture-pack.cjs artifacts/fixtures
node tools/truth-bench.cjs artifacts/fixtures/*.wav --out artifacts/audio-truth-report.json
\`\`\`

A report can be \`PROVEN\`, \`PARTIAL\`, \`BLOCKED\` or \`FAILED\`. If FFmpeg is unavailable, PCM sample statistics may still be proven, but the R128 section is BLOCKED and the overall report is PARTIAL. Never relabel sample peak as true peak or RMS dBFS as LUFS.

## Other probes

Run `npm run validators:probe` to record which optional validators and Android ADB tools are detected on the current machine. This is capability discovery only, not integration or verification.

\`\`\`bash
node tools/transition-check.cjs transition.wav --at 42.5
node tools/stem-reconstruction.cjs original.wav --stems drums.wav bass.wav vocals.wav other.wav
node tools/compare-bench.cjs baseline.json candidate.json comparison.json
node tools/soak-bench.cjs reference.wav --runs 30 --warmup 2 --out artifacts/soak.json
\`\`\`

Transition seam values are numerical warning signals, not a perceptual score. Stem reconstruction measures whether stems sum back to the source; it does not prove good isolation. Human listening remains a separate evidence stream.

## Ground-truth protocol

1. Start with the generated fixtures and record tool versions.
2. Add 10–30 legally usable reference tracks in a private local directory. Do not upload them to this public repository.
3. For each reference track, record its SHA-256, source format, sample rate, channels and a human-checked reference annotation.
4. Record BPM with beat timestamps or manually checked tempo; retain half-time/double-time alternatives rather than hiding them.
5. Record key only when the reference is independently checked; otherwise label UNKNOWN.
6. Run the same fixture/track through the current detector and the candidate detector.
7. Compare outputs using fixed acceptance thresholds agreed before the run.
8. Keep original inputs, output hashes, command lines, versions, JSON reports and listening notes together.
9. Repeat at least five times for performance-sensitive measurements.
10. Report failures and missing data. Never convert UNKNOWN or BLOCKED into a pass.

## Acceptance rule

A test is accepted only when the input identity, tool version, command, output and expected result are retained. Synthetic fixtures prove only the tested signal path. Real music, actual device playback and human listening are separate acceptance requirements.
