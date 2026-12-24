# Bedroom / kitchen: authored art and player-scale traversal

References:
- GDC Brendon Chung, [Wayfinding & Storytelling Techniques](https://gdcvault.com/play/1022118/Level-Design-in-a-Day): use architecture, readable routes and landmarks instead of instructions.
- GDC BioWare, [Rocket Man: Creating Flight for Anthem](https://www.youtube.com/watch?v=mPtrUFDZzWI): reference for readable flight presentation and traversal, not a copy of Anthem mechanics.
- Poly Haven [CC0 assets](https://polyhaven.com/license) and [Sweet Home 3D model collection](https://www.sweethome3d.com/free-3d-models/). Individual credits and source URLs in `dist/assets/authored/realistic/credits.txt`.

The original rooms and world scale are preserved (8 × 7 m bedroom, 4 × 7 m kitchen, 2.7 m ceiling). The opening is 2.20 × 2.35 m, centred on the existing NPC passage. A floor-level route and air route are both clear; the kitchen has a distinguishable cool light, tile floor, visible light-coloured portal, open approach to the cooker, and lower island to land on. The warm desk/window and bed orient players in the bedroom. No HUD arrows. The first hardware playtest found that the original nest roof blocked strafe input near spawn, so the nest was relocated along the bedroom edge. Its functional hide behavior is unchanged. The palette was tuned with material color multipliers, keeping authored texture/normal/roughness data.
 
Collision is not the render mesh. Keep the authored model at world-scale extents and use independent, simple collision proxies for its real solid surfaces. Scan-derived tabletop/legs and apron, bed clearance, cabinet divisions, distinct oven, and open double sink replace earlier made-up overlapping collision boxes. The stove and ending trigger remain at their original position. The near-floor presentation camera is clamped to physical vertical clearance without changing player motion. NPCs continue to use the existing nav grid, not a scripted route.

## Asset pipeline
Original source archives and Poly Haven glTF/texture data are in `asset-sources/realistic-furniture/originals`; they are not served by the site. See sources.json and the asset credits. Use `blender -b -t 2 -P tools/import-realistic-furniture.py -- asset-sources/realistic-furniture dist/assets/authored/realistic`, followed by `python tools/compact-furniture-glb.py dist/assets/authored/realistic`. Generate into a temporary directory for experiments. Source assets are unchanged. Imported models retain original textures, scanned normal maps and packed PBR response; rough linen measured base color, normal and roughness maps add actual weave detail, not a generated drawing. JPEG compaction is used on RGB textures; opaque normals use high-quality 4:4:4 encoding. Keep fallback models only for load failure. Runtime target: <=6.5 MiB for the fourteen furniture models, <=95k triangles, textures <=1024px. No additional dynamic lighting/shadow pass. 

Hardware playtest also exposed distance-dependent carpet triangles (depth precision). Use 0.0015 m in macro and 0.06 m in overhead/cinematic view, with the existing wing near-plane guard; mobile base camera pitch smoothly levels close to overhead obstacles, without changing flight input. Explicit right-hand free look remains independent.

## Hardware validation
- Runtime furniture: 6,706,976 bytes (~6.40 MiB), 87,862 triangles, 14 different authored GLB assets. Source files are retained separately.
- 34 Node test suites passed on the Windows checkout.
- Actual Chrome WebGL 2 on Intel Iris Xe / ANGLE D3D11: Start button; keyboard crawl through portal into kitchen; takeoff, turn, glide and land.
- Touch emulation at 844×390 and 390×844: ground movement, simultaneous joystick/flight input, turn, descent and ground state. All three sessions finished with actual game state ground. Physical phone GPU still needs validation.
- Before/after hardware captures confirmed overhead carpet depth artifact removed, and original nest blockage removed. All 14 assets loaded in each pass. Shader compiler produced its gradient-in-loop warning, no runtime exception. Short headless requestAnimationFrame cadence is not a GPU FPS benchmark.
