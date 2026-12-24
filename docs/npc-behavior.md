# NPC behavior foundation

## Design intent

The three NPCs should appear to have a life before the player arrives. The cockroach disrupts their activity rather than acting as a remote control that changes the next waypoint. Keep A (timid), B (brave), C (cook); no additional map or characters for this milestone.

## Architecture

- **Perception / memory**: record what each NPC sees or hears, last observation, and time. Do not read the player's hidden position as if the NPC knows it.
- **Decision**: existing priority BT handles urgent interruptions; a utility selector handles ambiguous ordinary tasks using personality, needs, distance, freshness and availability.
- **Activity / smart object**: authored actions have a goal, valid approach/facing anchor, duration, animation, availability/ownership, completion and interruption cleanup.
- **Locomotion**: path/avoidance owns navigation, acceleration and braking; actual traveled distance drives gait and footsteps.
- **Animation**: animator consumes semantic activity/action and gait, owns one-shot phase and crossfade. It must not choose AI targets or teleport actors.
- **Social scenes**: later coordinate participant roles, invitations, reservations and cancellation in a separate service; local events feed the BT instead of globally forcing all characters into the same state.
- **Emotion / reactions**: later fear, irritation, courage, startled, suspicion, help, fleeing, defensive slipper, arguing; use duration/hysteresis and context instead of every-frame rerolls. Bind sounds to real actions/events separately.

## Milestones

1. Reliable authored animation controller and locomotion/idle/sit transitions; one-shot startle/attack and data contract.
2. Data-driven daily activities, object anchors, task lifecycle, reservations, and a cooking behavior with multiple performances. Verify NPCs continue living when the player hides and return naturally after interruption.
3. Shared ambient social tasks and roles; stable, cancellable interactions independent of player.
4. Add dynamic emotional reactions, escape/seek help, slipper defense, social blame, and event-driven endings after the living baseline works. Evaluate with repeatable player scenarios and actual gameplay, not just passing unit tests.

## References

- Ubisoft GDC 2017, Helping It All Emerge: Managing Crowd AI in Watch Dogs 2: https://www.gdcvault.com/play/1024152/Helping-It-All-Emerge-Managing
- Ubisoft GDC 2021, Watch Dogs Legion group behavior architecture: https://gdcvault.com/play/1027239
- IO Interactive GDC 2013, Creating the AI for the Living, Breathing World of Hitman: Absolution: https://www.gdcvault.com/play/1019019/Creating-the-AI-for-the
- Game AI Pro, Bill Merrill, Building Utility Decisions into Your Existing Behavior Tree: https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter10_Building_Utility_Decisions_into_Your_Existing_Behavior_Tree.pdf
- Game AI Pro 2, Smart Zones to Create the Ambience of Life: https://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter11_Smart_Zones_to_Create_the_Ambience_of_Life.pdf
- GDC 2021, Square Enix, Driving Emotionally Expressive NPC Animations and Behaviors: https://www.gdcvault.com/play/1027102/AI-Summit-Driving-Emotionally-Expressive
- Existing licensed authored rig/animation source, Quaternius Universal Animation Library (CC0): https://quaternius.itch.io/universal-animation-library

This is an architecture inspired by published talks and chapters, not a reproduction of Rockstar's internal implementation. Start with three characters and measure their behavior with the validation in AGENTS.md.

## Implemented ambient foundation
Nine activity definitions (six bedroom, three kitchen) use walkable furniture anchors, authored facing, durations, per-person need/bias, recent-activity cooldowns, deterministic seeded variation and exclusive reservations. Each task travels, faces, performs, completes or interrupts; failed progress releases the claim. Seven local fixed pose performances express inspect, tidy, look, relax, stir, prep and check, separate from navigation and the existing fear chain. Current cooking actions stay at the stove to preserve the playable kitchen ending. No synthetic voice was added.

## Ambient social coordination
The bedroom characters can invite one another once both have completed an ordinary activity and their social needs are high. The partner may decline if occupied. A coordinator chooses a nearby pair of safe rendezvous points, assigns initiator/listener, waits for both to approach and face each other, and alternates talk/listen performances. Participants retain separate perception and BT; urgent reactions cancel the whole conversation and release both to their own behavior. Cooking remains a separate role; no generated voice or new NPC is introduced.

### Threat memory and anticipation

Sight and nearby wing noise update separate short-lived memories. Screams carry
the speaker's position, not the player's location. Panic, assistance and safe
spot scoring use these observations; hidden players are not tracked by their
live transform. A panic entry emits the scream immediately, but the character
plays a short startle before moving (timid 0.32s, brave 0.20s). The existing
fire-ending event contract is unchanged.

### Defensive prop

The brave actor can fetch the room slipper when it sees a roach outside
immediate attack range. Pickup is interruptible, ownership is exclusive, and
the prop follows the rendered right hand. A missed strike is recoverable; no
collision is inferred from the visual mesh. Close encounters can still use the
original stomp and swat, and the kitchen scenario retains its existing rules.

### Contextual disagreement

A's scream is remembered by B only if it was heard. When both actors recover,
the same social coordinator can start a one-off disagreement instead of casual
chat, with alternating gestures and existing Taiwanese voice clips. A new
threat cancels the conversation. No canned hostility loop or new UI is added.

### v67 presentation polish

- Investigation has a standing listening gesture; Search uses an authored
  crouching walk and crouched floor scan; Assist gestures toward the peer.
  These share navigation and BT but no longer share an indistinguishable pose.
- Added the three original CC0 UAL clips Crouch_Fwd_Loop, Crouch_Idle_Loop,
  and Fixing_Kneeling from the same rig. The compact GLB and sampled fallback
  pose data contain nine matching clips.
- Slipper pickup remaps the authored kneeling clip into 1.25 seconds. The
  grip at 57% is a semantic event; the actual skinned arm resolves a bounded
  two-bone reach toward the strap and then rises before pursuing. Interruptions
  release pickup claims; the grip stays with the actor if acquired.
- Tests measure real skinned wrist-to-grip distance at 30/60/120 FPS and
  validate unchanged limb lengths, transition weights and original gameplay.
