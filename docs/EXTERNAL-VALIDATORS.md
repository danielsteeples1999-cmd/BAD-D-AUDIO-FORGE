# External Audio Validators

Optional validators are kept outside the core Node.js dependency tree. The lab must remain runnable without Python packages or paid services.

## FFmpeg loudnorm

The truth bench calls FFmpeg's \`loudnorm\` analysis pass. It reports EBU R128 / ITU-R BS.1770-related integrated loudness, true peak and loudness range. A missing FFmpeg binary is recorded as BLOCKED, never silently skipped.

Check:

\`\`\`bash
ffmpeg -version
node tools/truth-bench.cjs path/to/reference.wav
\`\`\`

## libebur128

Use libebur128 as a second independent implementation when a native build environment is available. Record the exact library version, build flags, input hash and measurement output. Do not treat a wrapper around the same FFmpeg binary as an independent implementation.

Project: https://github.com/jiixyj/libebur128

## VERSA

VERSA is a Python audio/speech evaluation toolkit. It may be useful for selected perceptual or speech-oriented metrics, but many metrics are not designed for full-mix music/DJ quality. Before adopting a metric, document its task, input assumptions, reference requirements, score direction and known limitations.

Project: https://github.com/wavlab-speech/versa

The v0.1 lab does not claim VERSA is installed or executed. Add it only as an optional adapter with a pinned environment and a small validated test set.

## ViSQOL

ViSQOL compares a reference signal with a degraded/processed signal and estimates perceptual similarity. It is not a universal music-quality score and does not tell us whether a DJ transition is artistically better.

Project: https://github.com/google/visqol

The v0.1 lab does not claim ViSQOL is installed or executed. Any future adapter must record model/version, sample-rate conversion, channel handling, alignment and the reference/candidate hashes.

## Human listening

Use blinded A/B comparisons where possible. Keep listener notes separate from objective metrics. A metric can identify measurable change; it cannot replace the listener's judgement about groove, musicality, emotional fit or transition suitability.
