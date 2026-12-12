# BPM and Key Detector Benchmark

This benchmark compares detector outputs exported from BAD-D (or another detector) with human/reference annotations. It does not run BAD-D's detector code itself.

## Manifest schema

\`\`\`json
{
  "schema": "bad-d.detector-benchmark.v1",
  "tracks": [
    {
      "trackId": "private-track-001",
      "sourceSha256": "REPLACE_WITH_THE_REAL_64_CHARACTER_SHA256",
      "reference": { "bpm": 120, "key": "C major" },
      "candidate": { "bpm": 60, "key": "B# major", "confidence": 0.91 }
    }
  ]
}
\`\`\`

The example values are illustrative, not measured results. Replace the hash with the actual audio file hash. Keep private audio and manifests with private track identifiers outside this public repository.

## Run

\`\`\`bash
node tools/detector-benchmark.cjs private-detector-results.json detector-score.json
\`\`\`

## Scoring

- BPM is compared directly and with explicit half-time/double-time normalization. The relationship is preserved in the output instead of silently treating all tempo variants as identical.
- BPM errors are reported as absolute BPM and percentage error; summary coverage is reported within 1%, 2% and 5%.
- Key comparison supports enharmonic pitch-class equivalents and major/minor mode. Missing or ambiguous reference annotations are UNKNOWN, not incorrect.
- Confidence is retained but is not treated as calibrated probability.

## Required ground truth

For a real benchmark, manually verify reference BPM and key, preserve source hashes, and include a representative 10–30 track set. Do not use the detector being tested as its own reference. Report the number of scored and UNKNOWN tracks. A synthetic test of this scoring script proves only the scoring logic.
