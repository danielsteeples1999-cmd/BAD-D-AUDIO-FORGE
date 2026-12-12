# BAD-D Android Real-Device Audio Protocol

## Scope

This is a manual acceptance protocol for a physical Android phone. Cloud CI and browser emulation cannot prove that the user's phone sustains playback, survives screen locking or recovers from operating-system audio interruptions.

## Record before testing

- Phone manufacturer/model and Android version
- Chrome/WebView version
- BAD-D build/version and Git commit
- Audio output route (speaker, wired, Bluetooth)
- Battery saver and background restrictions
- Available storage and memory context
- Test date/time and tester
- Input audio SHA-256 (keep private audio off the public repository)

## Test sequence

1. Fresh launch: cold start, permissions, load a known test track.
2. Playback: play for at least 10 minutes; record unexpected pauses, underruns and UI freezes.
3. Screen lock: lock screen for 5 minutes, then 15 minutes; note whether audio continues and whether the app recovers.
4. App background: switch apps and return; verify playback state and UI state.
5. Interruption: receive a notification/call or change audio route; record pause/resume behaviour.
6. Bluetooth: connect/disconnect and change route; verify no duplicate playback.
7. Resource soak: run a 30-minute session; record memory pressure, heat, battery impact and dropped audio.
8. Recovery: force-stop/relaunch after a controlled interrupted session; verify IndexedDB/session recovery and no stale analysis reuse.
9. Export: export a known output and compare duration, sample rate, channel count, file hash and independent audio measurements.
10. Repeat critical tests after a fresh install and after an app update.

## Evidence

For each test save: exact build, steps, expected result, observed result, timestamps, screen recording/logcat where available, audio file hash and pass/fail/blocked status. Do not upload private tracks or personal logs to this public repository.

## Acceptance

A test is VERIFIED only when it has been performed on a named physical device and the evidence is retained. A CI pass is not Android-device verification. If a feature cannot be tested on the available phone, mark it BLOCKED and identify the missing capability.
