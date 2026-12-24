# Slipper rhythm defense (v69 prototype)

Design references: [Hi-Fi RUSH GDC](https://gdcvault.com/play/1034256/Developing-Hi-Fi-RUSH-Backwards), [Soundfall GDC](https://gdcvault.com/play/1028792/), [Rhythm Doctor](https://www.rhythmdr.com/), [Sekiro official mechanics](https://support.activision.com/uk/en/sekiro/articles/sekiro-shadows-die-twice-game-mechanics).

A slipper attack still has its normal windup and may be dodged. Only a valid imminent collision with an armed attacker enters the single-lane QTE. The simulation freezes while the actual 3D attack continues visually in slow motion. There is one note and one target. Space or touch of the target consumes the note exactly once; tapping during the early count-in has no effect, and early or late mistakes cannot be overwritten. Perfect ±55 ms, Good ±120 ms, Miss otherwise. Both successful grades disarm and stagger the attacker; Perfect has longer recoil and a stronger visual burst. Miss resolves the original hit. The dropped slipper becomes recoverable only after its rebound lands. Other NPCs and gameplay timers cannot act during the defense. Pausing restarts the count-in rather than punishing a hidden tab.

The `rhythm-defense` module judges seconds with a monotonic clock; `rhythm-overlay` owns the single-note DOM; `npc-ai` owns the one-shot resolution; `slipper-visual` renders the actual released prop; `parry-vfx` renders world-space sparks. `scream-audio` uses AudioContext's presentation time via getOutputTimestamp when available, and performance.now otherwise. Suno-generated instrumental "Parry the Pulse" A is 120.2 BPM, 4/4. The song's measured beat map is held in rhythm-chart.js; the note is its fourth beat, not a rounded BPM assumption. Playback uses the unchanged recording and an excerpt scheduled on the shared clock; if the recording is unavailable, existing non-musical contact sounds provide timing cues only. No new music or sound is synthesized in code.

Suno free tier: use only in the personal non-monetized prototype under Suno's [free tier guidance](https://help.suno.com/en/articles/9601601). The owner approved one download credit; audio was obtained through Suno's approved download and preserved unchanged. The source song remains in the user's Suno library. 

## Verified laptop playtest
Intel Iris Xe / ANGLE Direct3D11 actual WebGL 2. Normal player input (no teleport/test UI) approached the brave NPC; its real slipper attack activated the single lane. Four fresh encounters: keyboard Perfect (survived); no input Miss (original loss UI); 844×390 mobile touch Good (survived); 390×844 mobile touch Good (survived). In all four sessions the real browser logged suno-track. 35 automated suites passed. Physical phone GPU still untested. Source audio was decoded from the owner-approved original 15.576 s MP3; the game schedules the measured fourth beat at 1.75085 s, with a short playback excerpt.

## v70: beat-driven blocking

Inspired by Hi-Fi RUSH rhythm-action feedback, the held-slipper performance uses the measured four-beat chart: load, coil, apex, impact and graded recoil. Low targets use an authored kneeling base and bounded wrist IK. The prop is sampled before hit resolution and preserves the release transform. The camera frames the actor rather than chasing the accelerating wrist. No audio assets or judgment windows changed. Miss presentation completes before loss UI.

Validation v70: 36 Node suites, including actual authored joint lengths at low/high targets and 30/60/144 Hz sampling. Laptop WebGL (Intel Iris Xe, ANGLE D3D11): normal-input ground approach triggered the actual slipper attack; keyboard Perfect survived, Miss reached the loss UI after recovery, 844x390 and 390x844 emulated touch Good survived. Separate normal-input bedroom/kitchen traversal, launch, climb, turn and glide/landing passes in desktop, landscape and portrait were visually checked. Physical phone and airborne QTE encounter still unverified. Browser audio was muted; the existing Suno track load/scheduling path was observed without changing the recording.

## v71: three-hit combo

The same Suno recording and measured chart drive a single three-note encounter. The first measured beat is the cue; the other three already measured beats are the contact points. Each input is judged once. Early count-in is ignored, missing any strike ends the sequence; complete Perfect requires all three Perfect, otherwise Good. First two successful strikes retain the slipper in the NPC hand and play short contact / recoil / re-load feedback. Only the final hit invokes existing BT disarm and stagger. Other simulation actors cannot act until finished. No new audio or new Suno request.

Attack polish: a planted kneel transitions with torso counter-rotation, shoulder-led arc and increasing acceleration into contact. Both IK and prop rendering share an actual sole plane and strap grip, so it is the broad sole that faces the insect (not the toe). Final strike uses greater torso drive. Intermediate rebounds stay attached to the hand.

Validation v71: 37 automated suites, including three fixed note judgments, frame-rate edges, early/late presses, no repeated upgrade, intermediate ownership/frozen world, final one-shot disarm, sole-plane and strap alignment. Laptop WebGL Intel Iris Xe/ANGLE D3D11 normal-input encounters: keyboard three Perfect survived; no input missed first and lost; one Perfect then second Miss lost; 844x390 and 390x844 touch emulation achieved three Perfect. The renderer was inspected across the three heavy strikes and the original walk/flight/turn/glide paths were regression-tested before the final isolated strike polish. Physical phone and airborne QTE remain unverified. Playback was muted during validation; existing Suno track scheduling observed, unchanged audio file.

## v72: authored Taiwan blue-white slipper

Replace only the presentation asset with Kin Chen's CC0 Blue and White Slippers. Sole, grip, owner state, hit detection, timing and rebound path use the existing v71 transform and logic. The original low-cost mesh remains a load-failure fallback.

Validation v72: 38 automated suites passed; original source GLB preserved under asset-sources. Actual laptop WebGL Intel Iris Xe / ANGLE: authored slipper load confirmed in all five natural-input encounters; desktop triple Perfect, first and second Miss, landscape 844x390 and portrait 390x844 touch triple Perfect. Inspected original blue/white material, pickup and contact/rebound frames. No audio change; device emulation is not a physical-phone test.

## v73: repair original asset bake and continuous hand anchor

The official optimized GLB's sole albedo already contained broken blue/white islands. The author's original .blend uses separate material slots. A fresh unique UV bake preserves the original procedural albedo, normal detail and per-material roughness. The model remains 6190 triangles at 28 cm; the raw original .blend and GLB are retained. The rendered strap now follows the wrist throughout carry / wind-up / impact, and wind-up rotation is continuous instead of a hard state flip. No gameplay timing or hit logic changed.

Validation v73: 38 automated suites; keyboard Good/Perfect/Perfect survived, first Miss and partial Miss lost, landscape and portrait touch emulation both triple Perfect. Laptop Intel Iris Xe actual gameplay frames confirm clean blue sole through contact and white/blue strap and sole boundaries. Physical phone remains unverified; no audio changes.

## v74: readable encounter and forgiving controls

Five seconds of initial attack grace; visible wind-up warning and a 1.1-second Ready phase before the existing Suno recording starts at 0.67 playback rate. Its measured beat timestamps scale by the same rate, for ~0.75s between contacts and >2.2s from encounter start to first contact. One timed input per beat, Perfect +/-95ms, Good +/-200ms; earlier input cannot consume a note. No source music edits; existing recording only. Early dodge remains available in the wind-up; no changes to NPC routines or flight controls.

Validation v74: 38 automated test suites, including spawn grace, dodge, warning lead, ready and timing boundaries. Actual laptop WebGL Intel Iris Xe: three Perfect via keyboard and emulated landscape and portrait touch; first Miss and partial Miss both lost. Real keyboard and touch bedroom/kitchen movement, launch, turn and glide/landing regression captured. Physical phone and audible perception unverified; audio was muted.

## v76: squash ending

A failed note resolves the existing single attack once, freezes the world, and unlocks the separate squash ending only after its 4.65-second performance. The actual slipper and skinned kneeling attacker remain present. Close exterior cut, held stomp/contact, flattened world roach, pooled stylized amber splatter and droplets, then a slow upward camera retreat and fade to black. The ending uses a runtime gameplay still; the collection fallback is a cropped actual laptop gameplay frame, not a generated meme. Existing impact audio cue is aligned to the visible contact; no new music. Successful parries and other endings retain their original flow.

Validation: 40 automated suites. Real laptop WebGL Intel Iris Xe: first note miss, second note miss after one Perfect, and both landscape/portrait touch emulation display the full squash ending; three Perfect survives without unlocking it. Actual gameplay generated the still and 128×128 GIF. Phone hardware and audible sound not verified (muted).

## v77: staged squash performance

References: [Why Your Death Animation Sucks](https://gdcvault.com/play/1022759/Game-Feel-Why-Your-Death), [Powerful and Effective Animation](https://gdcvault.com/play/1021656/Powerful-and-Effective-Animation-for), and [Juicing Your Cameras With Math](https://www.gdcvault.com/play/1023557/Math-for-Game-Programmers-Juicing). Design: keep the first-person anticipation, cut low, accelerate into actual contact, hold the strike, lift the slipper, one brief antenna twitch and NPC downward glance; then retreat upward and fade. No meme or new ending text/artwork. Original audio cue is preserved and triggered at the presentation impact, not a wall-clock deadline. Bound presentation time to 33 ms per rendered frame so even a first-shot shader stall cannot skip the impact. Only the finishing strike receives extra torso lean to reach the support surface without stretching bones.

Validation: laptop Intel Iris Xe normal-input tests first miss, partial miss, triple Perfect, landscape and portrait mobile emulation. Final isolated torso contact check: actual sole centre 6 mm above floor at target, horizontal error under 1 mm on the sampled encounter; no detach or teleport. Physical phone, airborne death and audible sound are unverified (muted browser). 40 automated suites cover impact hold across frame rates, fade, pose, ending uniqueness and gameplay regressions.
