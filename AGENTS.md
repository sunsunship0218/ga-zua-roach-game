# 嘎抓！ / Ga-zua — Project Agent Guide

## Development

- Maintain exactly one long-lived development branch `dot/development`; commit and push each tested change there, and fast-forward `main` only on explicit deployment. Do not create per-version branches.

- Keep player input, movement/flight physics, camera presentation, animation, rendering, and NPC behavior in focused modules. Preserve working controls and existing gameplay unless the change explicitly requests them.
- Make one cohesive change per commit. Test before committing and report actual results. Do not deploy a change that failed validation.
- Use the existing Three.js game and original assets; do not substitute a mock scene, generated screenshot, or staged offline render for gameplay evidence.

## Validation (required for gameplay/rendering changes)

1. Run the automated tests in `tests/*.test.mjs`. Add a regression for the concrete bug, including edge cases, portrait and landscape aspect ratios, and relevant frame rates.
2. Open the actual game build in a browser. Enter via its Start button and use ordinary player inputs (not teleporting or editing internal game state).
3. Inspect the real first-person gameplay camera while walking forward/backward, moving left/right, turning and looking around; take off, flap, climb, descend, turn while flying, release to glide, land on floor/furniture, take off again. Check the head, antennae, wings, legs, attachment points, near-plane clipping, camera comfort and collisions.
4. Exercise keyboard/mouse and mobile controls (joystick, flight button, camera swipe, simultaneous two-thumb gestures when supported); check portrait and landscape. For visual or mobile fixes, reproduce the reported scenario and inspect multiple frames, during transitions and steady motion, with the actual renderer (WebGL/GPU where available).
5. Save actual gameplay screenshots or a short GIF when useful. Clearly distinguish automated results, actual playtest results, and unverified device/rendering conditions. A unit test, a fixed camera, or a CPU fallback alone cannot certify a GPU/phone-specific visual bug.
6. If actual gameplay testing is blocked, report exactly what is missing; do not claim the visual issue is fully verified. Ask for the needed device access or have the owner verify the specific case. Preserve the previous working build if a blocking regression is observed.

For validation, never add a test-only UI to the published game; use a private/local preview of the real build. Use normal deployment only after tests and the applicable gameplay checks, or explicitly label the remaining verification gap.
