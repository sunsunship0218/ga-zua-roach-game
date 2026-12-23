# Flight control responsibilities

- `input.js`: physical pointer/keyboard routing, thumb ownership, movement and wing actions.
- `insect-motion.js`: existing crawl motor, takeoff preparation and insect animation cues.
- `mobile-flight-controller.js`: mobile launch handoff, response curve, yaw rate, pitch and short ground-momentum carry; no Three.js or DOM dependency.
- `air-flight.js`: device-independent forward flight speed, heading, lift/glide commands.
- `sky-flight.js`: altitude integration and landing limits; collision bounds supplied by the caller.
- `free-look.js`: relative camera offsets and return-to-centre, independent of the flight command.
- `game.js`: frame orchestration, collision, state transitions, and presentation integration.

At mobile takeoff, the live camera heading is the initial air heading. The left stick is consumed once by the flight controller; prior crawl momentum is blended into forward velocity only for the short launch transition. Right-hand look affects presentation only. Ground locomotion and desktop controls remain unchanged.
