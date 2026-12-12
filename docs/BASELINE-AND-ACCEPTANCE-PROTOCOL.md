# Baseline and Acceptance Protocol

## Stage 0 — Toolchain

Record Node, OS, FFmpeg and optional validator versions. Run \`npm test\`. Do not proceed if the local self-test fails.

## Stage 1 — Synthetic baseline

Generate the eight deterministic fixtures. Save the JSON report and confirm that each expected condition is visible. These fixtures validate the measurement pipeline, not BAD-D's musical intelligence.

## Stage 2 — Reference music baseline

Use 10–30 legally usable tracks held locally. Include different durations, genres, dynamics, tempos, keys and source formats. Record hashes and annotations. Never commit the tracks to this public repository.

## Stage 3 — Detector comparison

For BPM, retain beat timestamps and allow half/double-time interpretation. For key, retain confidence and mark ambiguous tracks UNKNOWN. For loudness, compare against FFmpeg R128 and, where available, libebur128. Record error distribution, not only average accuracy.

## Stage 4 — Processing regression

Run the same inputs through baseline and candidate processing. Compare output metrics and hashes. Investigate every new clip, dropout, silence increase, unexpected loudness shift or true-peak increase. Use blinded listening for perceptual claims.

## Stage 5 — DJ transition checks

Record transition timestamp, source track hashes, BPM/beat grid, fade/overlap parameters and output hash. Run seam checks, loudness/peak checks and listening notes. A low seam-step number alone does not prove a good transition.

## Stage 6 — Stem checks

Record model/version, input hash, output stem hashes, alignment, sample rate and channels. Run reconstruction residual, then evaluate isolation/leakage and listen to each stem. Reconstruction alone is not separation quality.

## Stage 7 — Android

Follow the physical-device protocol. Keep CI, desktop and real-phone results separate.

## Status vocabulary

- CLAIMED: stated by a worker.
- IMPLEMENTED: code exists.
- OBSERVED: output/log captured.
- VERIFIED: independent reproduction or physical-device evidence.
- ACCEPTED: human accepted against criteria.
- RELEASED: deliberately promoted to production.
- UNKNOWN / BLOCKED / FAILED / STALE / CONTRADICTORY: preserve these labels.

## Exit criteria

The experiment is complete only when its scope, inputs, methods, versions, results, limitations and next action are recorded. Do not merge or release production code from this lab automatically.
