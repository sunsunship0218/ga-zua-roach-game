# v75 — Player-observable activities and accessible encounters

Design references (developer talks, not claims about GTA internals):
- [Watch Dogs 2: Helping it all](https://media.gdcvault.com/gdc2017/Presentations/Blouin_Payer_Helping_It_all.pdf): authored activity attractors, dynamic interactions, and staged reactions.
- [HITMAN Levels as Social Spaces](https://ubm-twvideo01.s3.amazonaws.com/o1/vault/gdc2019/presentations/MettePodenphantAndersen_HitmanSocial.pdf): space and NPC roles inform gameplay.
- [Untitled Goose Game: Digital Location Scouting](https://www.gdcvault.com/play/1027183/Google-Maps-Not-Greyboxes-Digital): map layout serves player activity.

The existing three NPCs, room dimensions, controls, and BT structure remain. Existing reaction priorities interrupt daily tasks. A bedroom NPC can visit the cook once a normal activity completes; the cook turns and listens, then returns to cooking. Ordinary social invitations defer during this visit; an actual threat still interrupts. Shared social anchors near the doorway create readable cross-room activity.

Measured mannequin and furniture contacts: chair seat z=-1.779..-1.430, y=.442..446. The original pelvis was ~33 cm behind the seat; the presentation offsets the seated layer using its normalized clip weight without moving the AI body. Desk/dresser/wardrobe/cook wrist targets are measured against the actual rendered furniture; bounded two-bone IK is applied to the skinned model after its torso lean. The spoon handle follows the actual wrist and the tip stays within the cook's pan. No collision or attack timing is driven by the visual IK.

Encounter accessibility:
- Brave NPC retains a witnessed threat while turning to fetch the real slipper; the playable mode prefers the slipper before generic attacks. During anticipation only, track a visible target then lock the swing so intentional dodges still work.
- Open island hotpot has a 47 cm visible mouth, unobstructed overhead approach, and soft steam landmark; the stove's separate cookware retains the fire accident. Brake horizontal drift within the opening only on intentional descent; crawling on the table can climb the real rim and fall inside. No invisible enlarged death volume or forced attraction. A held upward flight when blocked by a low real obstacle can rise past the tabletop; back off from an overhanging lip through collision-checked free space. Ordinary wall collisions and flight dynamics remain.
- Pot triggers only on downward liquid-plane crossing within the visible opening by flight or a crawl over the rim.

Validation: 39 automated suites including real GLTF bone contact across clip phases, utensil targets, autonomous visits in four seeds, genuine fetched-slipper QTE, dodge and missed rhythm inputs, pot crawl at 30/60/120 FPS, and collision clearance. Laptop WebGL Intel Iris Xe: keyboard and both emulated touch orientations achieved triple Perfect; missed and partial attacks lost. Desktop and landscape touch using ordinary input flew from spawn via the kitchen into the island hotpot and displayed the existing meme ending. Read-only diagnostic position snapshot was used in a separate unshipped build to observe trajectory; no teleport or state writes. Physical-phone results and audio perception unverified (muted test; director audio was excluded from local HTTP server).
