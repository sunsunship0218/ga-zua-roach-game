# Slipper heel grip

Visual reference: the hand holds the heel of a real sandal and the broad toe/sole points toward the insect, rather than the band. See https://www.businesstoday.com.tw/article/category/183030/post/202405190018/ (photograph) and https://news.ebc.net.tw/news/living/121018 (human reaction and lifted slap reference). No source images are included in the game.

The authored shoe geometry is toe-negative-Z; the render child rotates 180 degrees about Y, leaving the original GLB untouched. Gameplay grip coordinates are heel-negative-Z. Pickup reaches the identical transformed grip anchor, and the animation rotates the same shoe under the hand. The forefoot contact point is used by the strike frame, parry VFX and squash measurement. The rhythm timings and BT remain unchanged.

## Elastic rendering

The original glTF meshes are copied into runtime skinned meshes; Heel, Midsole and Forefoot share one skeleton. The heel is rigid, while the strip and sole use the same longitudinal weight function so the band does not detach at its anchors. A damped spring derives bend from measured linear/rotational acceleration of the held prop. Fixed substeps and angle limits keep the bend stable at variable frame rates. At contact the broad forefoot stays flat and the free tip recoils upward, then settles; the physical contact calculation uses the deformed point. This is a lightweight secondary-animation approximation, not a material-measured finite-element simulation. Existing BT, rhythm chart and collision stay unchanged. Visual reference: https://news.ebc.net.tw/news/living/121018 (lifted sandal slap and recovery).
