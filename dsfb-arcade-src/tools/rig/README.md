# Rigging the anime heroines

All figurines are single meshes; `rig.mjs` puts a humanoid skeleton at landmarks from `marks.json` and computes skin weights.

Landmarks are in each model's raw coordinates (the mesh as `unrig.mjs` / `flat.mjs` writes it: y from -1 to 1, the figure facing +x, her right arm on +z).
Arm landmarks must sit *inside* the limb in all three axes; if a hand's x is wrong, the hand mesh never follows its bone and stretches.

Workflow (needs `npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp`, `"type": "module"`):

1. New model: `node slim.mjs src.glb x.slim.glb 40000 && node flat.mjs x.slim.glb x.flat.glb`.
   Existing rigged model: `node unrig.mjs public/assets/3d/anime/x.glb x.flat.glb`.
2. `node dump.mjs` / `node dumpsk.mjs x.rig.glb x` writes positions, UVs, weights for the Python views.
3. `python3 views.py x` (full views with landmarks), `python3 views.py x cy cz cx half` (zoom), `ARM=1 ...` (arm close-up).
4. `python3 refine.py x LR [name=z,y[,x] ...]` centres elbow / wrist / handEnd inside the limb (x from a slice of the mesh).
5. `node rig.mjs x x.flat.glb x.rig.glb`, then `python3 check.py x`: hands red/blue, forearms orange/green.

Per-model keys: `rad` (bone radii), `armMaxY`, `base` (standing correction), `crossLegs` (legs cross below the knee),
`noArm` (boxes of cloth next to a hand that must not follow the arm). The rigger also cuts triangles that a raised arm
would stretch across a sharp arm/cloth seam, and keeps hair and capes beside the thighs off the leg bones.
