# BAD-D // AUDIO FORGE

Standalone specialist laboratory for real music and DJ/audio engineering experiments.

Music brain: listen, analyse, transition, tune, compare, validate.

Capabilities:
- real audio fixture experiments
- signal and continuity measurement
- BPM/key/phrase/timing validation
- transition experiments
- perceptual-vs-numerical testing
- failure/recovery attacks
- regression evidence
- resource and long-run testing
- explicit future Auto-DJ adapter validation

Never modify private BAD-D production. Never treat simulation as production evidence.

Start with CLAUDE_NOW.md, then EXPERIMENT_PRIORITY_QUEUE.md, then only files required for the active experiment.

First milestone: AUDIO-AUTODJ-001.


## Audio Truth Bench

The lab now includes a deterministic PCM fixture pack, sample-domain WAV analysis, optional FFmpeg EBU R128 measurement, transition seam inspection, stem reconstruction measurement, regression comparison and a Node test suite.

Start here:

- [Audio Truth Bench](docs/AUDIO-TRUTH-BENCH.md)
- [Baseline and acceptance protocol](docs/BASELINE-AND-ACCEPTANCE-PROTOCOL.md)
- [BPM and key detector accuracy benchmark](docs/DETECTOR-ACCURACY-BENCHMARK.md)
- [External validators: FFmpeg, libebur128, VERSA, ViSQOL](docs/EXTERNAL-VALIDATORS.md)
- [Android real-device protocol](docs/ANDROID-REAL-DEVICE-PROTOCOL.md)
- [Proposed production adapter contract](docs/PRODUCTION-ADAPTER-CONTRACT.md)

Run \`npm test\`, then \`node tools/fixture-pack.cjs artifacts/fixtures\`, then \`node tools/truth-bench.cjs artifacts/fixtures/*.wav\`.

No private production code or music is included. The adapter contract is proposed only; no production connection, merge or deployment is authorised by this lab.

BPM/key detector exports can be scored with `node tools/detector-benchmark.cjs manifest.json result.json`.

Run `npm run soak:bench -- reference.wav --runs 30 --warmup 2` to measure repeated parser time, CPU and process memory. This does not measure the full BAD-D playback UI or external decoder processes.

Run `npm run validators:probe` to record which optional validators and Android ADB tools are actually available on the current machine. Detection is not proof of integration or validation.
