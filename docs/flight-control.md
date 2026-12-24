# Flight control responsibilities

- `input.js`: physical pointer/keyboard routing, thumb ownership, movement and wing actions.
- `insect-motion.js`: existing crawl motor, takeoff preparation and insect animation cues.
- `mobile-flight-controller.js`: mobile launch handoff, response curve, speed-based yaw rate, pitch, mobile propulsion/drag and short ground-momentum carry; no Three.js or DOM dependency.
- `air-flight.js`: device-independent forward flight speed, heading, lift/glide commands.
- `sky-flight.js`: altitude integration and landing limits; collision bounds supplied by the caller.
- `free-look.js`: relative camera offsets and return-to-centre, independent of the flight command.
- `game.js`: frame orchestration, collision, state transitions, and presentation integration.

At mobile takeoff, the live camera heading is the initial air heading. The left stick is consumed once by the flight controller; prior crawl momentum is blended into forward velocity only for the short launch transition. Right-hand look affects presentation only. Ground locomotion and desktop controls remain unchanged.

## Mobile takeoff and precision flight

Touch flap applies lift immediately (the broader camera area still uses its short hold threshold to distinguish a swipe). Initial horizontal momentum stays continuous, while the left stick can turn from the first airborne frame. The speed-dependent steering controller allows tighter turns near furniture and reduces bank as speed drops.

Neutral input slows powered forward travel rather than accelerating to cruise. Up adds thrust and climb; down brakes and descends, including while flap is held. Release conserves forward motion with drag and descent; there is no sustained hover or reverse flight. The shared air integrator receives mobile commands and speed-response rates, leaving desktop defaults unchanged.

Sources: Sky official flying controls, Infinite Flight control settings, and Unreal Engine Character Movement Component air-control boost. These are inspirations, not copied implementations.

## First-person anatomy
The macro head retains the authored subdivided mesh, antenna rig and PBR textures. `roach-firstperson.js` adds small lateral compound eyes, a labrum, paired mandibles and segmented palps. The mouthparts use subdued secondary motion; the wing membrane uses a camera-local clone of the original rig, sharing mesh/texture data and copying local bone and morph poses from WingOpen/WingFlap. No per-frame vertex or normal rewriting. Camera position is slightly more dorsal/rearward; ground inspection aligns with the physical body, but flight keeps the macro head in camera space to avoid near-plane body clipping. Compound eye bump relief is scaled to a real macro surface. No changes to flight input, speed or collision. Anatomical reference: https://insects.ucr.edu/we-ch-4 and https://zenodo.org/records/7519633.

Model references: [OndoreLibre's original rig (CC0)](https://blendswap.com/blend/5384), [Playroach photogrammetry/retopology workflow](https://sketchfab.com/blogs/community/the-making-of-playroach/), [American cockroach CC0 scan reference](https://sketchfab.com/3d-models/cc0-american-cockroach-p-americana-a2dc933f9c4f46b897fc041a1d9d3e47). The existing CC0 rig remains the production asset; the scan is a visual reference only.

## V60 phone screenshot and render budget
The cropped head asset had an open posterior edge: reuse the body-weighted thorax/abdomen faces from the original artist's model in the macro head's rest space. Recess the smaller lateral eyes and place mouthparts beneath the face. Keep the original wing rig attached to that continuous body. Merge articulated rigid mouthpart pieces into one mesh per pivot.
Mobile-only frame timing adapts AO taps, denoising, lens postprocessing and finally render resolution after sustained slow frames; shadow updates are capped at 30 Hz. Input, simulation and collision still update at the normal frame rate, and desktop quality is unchanged. No claimed measured FPS on the user's phone.

## V61 first-person wing animation
A model-space inspection found that the prior cloned rig produced different bounds from the original artist's wing mesh, so its transformed wings were not reliably aligned. Bake a low extended pose of the original WingFlap clip offline (`tools/bake-fp-wings.mjs`); use two rigid meshes attached to the original wing hinge coordinates and animate a small mirrored rotation. Preserve UVs and original wing material. No first-person skinning, vertex updates, collision, or physics. The full authored clips remain in the external actor/ending view.

## V62 wing button / burst takeoff
Both input devices launch immediately on button press. Initial forward speed is 1.38 m/s and initial vertical velocity 2.15 m/s, using live aim rather than mixing in a slower crawl vector. A tap grants a short minimum powered pulse (160 ms); a held button continues powered flight, release glides, and pressing again while airborne requests another short boost. The 280 ms tapered boost targets 1.85 m/s forward and 2.20 m/s upward without changing cruise caps. Brake input reduces boost and collision suppresses it. Neutral mobile input now cruises at 0.90 m/s, down brakes to 0.20 m/s, full input climbs or brakes normally; high-speed mobile yaw retains slightly more responsiveness. Right-half hold remains a ground shortcut but camera touches during flight do not activate boost. Existing flapping animation/audio follows the effective pulse with no wing physics. Ground motor, collision, view controls, and model unchanged.

## V63 first-person wing transition
First-person rigid wings retain the authored mesh lengths and fixed hinges. Extension now interpolates a folded-to-open rotation instead of scaling the open mesh. The phase and powered stroke amplitude transition continuously between boost and glide; the smallest tucked-wing edge fades before hiding (using a dedicated first-person material) and reset explicitly after a round. The independent render pass, body rig, camera and flight motor are unchanged.

## V64 first-person near-plane protection
The mobile screenshot exposed clipping under combined body pitch/yaw/roll and narrow-screen offsets. The small rigid wing meshes are evaluated in camera space after the final head pose. If required, move the entire camera-local viewmodel forward by the exact clearance, with smooth recovery; this preserves wing root, anatomy, camera and flight physics. Dedicated first-person wing material uses slightly higher roughness to reduce harsh highlights. The regression sweeps 405 camera/body poses, including portrait aspect ratios.

### Wing-root seam
The torso mesh uses a +0.13061696 model-space bind offset; the first-person baked wing rig formerly omitted it. Copy the actual torso mount offset and inset each hinge 0.025 model units into the thorax. The integration test raycasts the real torso at each hinge height and requires the hinge to lie inside its surface. Geometry and material remain authored; the common camera-space clearance still applies.
