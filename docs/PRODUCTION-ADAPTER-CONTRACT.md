# BAD-D Production Adapter Contract — Draft

Status: PROPOSED / NOT IMPLEMENTED / NOT APPROVED.

The Audio Forge lab must not import or modify private production code directly. Any future integration must use a small, explicit adapter contract reviewed by a human.

## Proposed input

- \`jobId\`: stable experiment identifier
- \`sourceHash\`: SHA-256 of the exact source audio
- \`sourceFormat\`: codec/container/sample rate/channels/duration
- \`analysisVersion\`: detector/build identifier
- \`parametersHash\`: hash of all processing parameters
- \`fixtureId\`: stable reference fixture identifier where applicable

## Proposed output

- \`status\`: PROVEN / INFERRED / UNKNOWN / BLOCKED / FAILED
- \`sourceHash\`: must match the input identity
- \`analysisVersion\`
- \`measurements\`: typed values with units and method
- \`evidenceRefs\`: paths or immutable references to logs/reports
- \`warnings\`: explicit limitations and untested conditions

## Non-negotiable rules

1. No production write path from this lab.
2. No silent fallback from a failed detector to a fabricated value.
3. Every cached result must include source identity and analysis/parameter version.
4. Measurement names must distinguish RMS dBFS, sample peak dBFS, true peak dBTP and integrated loudness LUFS.
5. The adapter must reject mismatched source hashes and unsupported schemas.
6. Production adoption requires a separate PR, human approval, independent verification and rollback plan.

This document is a design contract only. It is not an implemented adapter or authorization to connect to production.
