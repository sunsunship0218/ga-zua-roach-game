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
