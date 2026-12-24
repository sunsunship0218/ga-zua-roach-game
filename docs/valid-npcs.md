# VALID NPCs

Three authored East Asian casual avatars from the VALID Avatar Library (MIT): Asian_F_1_Casual, Asian_M_2_Casual, Asian_M_1_Casual. Original compressed GLBs and license are retained in asset-sources/valid. Runtime GLBs preserve the source meshes, skin, materials, embedded textures and selected facial blendshapes.

- Original: https://github.com/google/valid-avatar-library
- GLB distribution: https://github.com/c-frame/valid-avatars-glb (c539a28)
- Dataset paper: https://www.frontiersin.org/journals/virtual-reality/articles/10.3389/frvir.2023.1248915/full
- Existing Quaternius UAL CC0 clips are retargeted offline with node tools/retarget-valid-npc.mjs, preserving local rest rotations and using a scaled pelvis translation. Original mannequin fallback is unchanged.
- Logical bone aliases retain the existing behavior-tree, locomotion, IK, grip and attack interfaces. Face controller consumes existing fear, action, startle and voice event timing; no changes to AI decisions.
- Actual skin determines arm IK; an impact-only bounded torso correction accommodates different arm lengths without stretching the limbs or detaching the prop.
- Meshoptimizer decoder uses the bundled MIT license in dist/vendor/meshopt-LICENSE.txt.