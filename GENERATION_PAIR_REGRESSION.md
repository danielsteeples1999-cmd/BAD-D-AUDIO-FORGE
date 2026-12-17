# AUDIO-PAIR-REGRESSION-001 — Generation Pair Comparator

Purpose: compare two takes from one Suno generation or one source-linked remix generation without deleting, hiding, moving, or automatically selecting either take.

## Inputs

The versioned contract is `contracts/generation-pair.schema.json`. The normalizer in `tools/suno-pair-adapter.cjs` maps Suno library metadata and analysis fields into that contract. It requires two takes and records lineage confidence separately from analysis results. Use anonymised clip references in public fixtures; never commit private song IDs, signed media URLs, credentials, lyrics or private metadata.

## Rules

- BPM disagreement greater than 3 BPM is flagged for independent timing review.
- Key and meter disagreements are flagged as technical contradictions.
- Runtime divergence greater than 20% and section-count divergence greater than 30% are arrangement flags, not proof that one take is worse.
- Incomplete analysis remains UNKNOWN.
- Listening impressions remain a separate evidence field.
- The comparator never chooses a preferred take: `automatic_winner` is always null.

Thresholds are initial experiment defaults, not validated universal tolerances. Calibrate them against independently measured fixtures before production use.

## Run

```sh
node tools/suno-pair-adapter-test.cjs
node tools/generation-pair-regression-test.cjs
node tools/generation-pair-regression.cjs fixtures/generation-pair-regression-cases.json
```

## Evidence boundary

This tool validates pair-level metadata comparisons. It does not decode audio, independently estimate BPM/key, prove a song is mix-ready, or replace human listening. Real-room acoustic validation requires controlled recordings and ground truth.
