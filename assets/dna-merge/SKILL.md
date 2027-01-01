# DNA Merge — Desert Arc × Coastal Twisted × Neon Fiber Flower

## Purpose
Merge two architectural DNAs across a whole mega-city image without losing the master layout: first the entire curved arc behind the twin towers, then the foreground towers, then the landscape surface. Proven on 1 Jan 2027 in three stages.

## Inputs / Provenance
- Stage A `desert-all-twisted-1440x2560.jpg` (1440×2560, MD5 `194df4e5040a7fcda7ced352d59e74bf`) — desert arc city, white twisted lattice DNA applied to arc + twin towers.
- Stage B `coastal-twisted-dna-1440x2560.jpg` (1440×2560, MD5 `f7e1eec2a9877046db55ac398dacbead`) — same DNA transferred to coastal desert city, sea/roads/camera kept.
- Stage C `coastal-neon-fiber-2160x3840.jpg` (2160×3840, MD5 `10eded4aca652b18d52116088cc0c922`) — desert replaced 100% by neon fiber-optic carpet + flowers, max glow HSL.
- Donor uploads: `77C788B9-...-photo-8624415C-...jpg` MD5 `63f8524227c5ff9a022cab980fd81569`; `A7BEE3C3-...-photo-F69CF214-...jpg` MD5 `8129ae6e234d48cc1fa035a5eae7c67e`.
- Native generation 1152×2048; 1440×2560 and 2160×3840 are Lanczos upscale + unsharp, never call native 2K/4K. AI edit regenerates pixels — DNA fidelity is visual, not pixel-lock.

## DNA Definition (donor)
White twisted lattice towers: flared branching base, S-waist, feather crown, triangular diagrid skin, skybridge between twins, green refuge bands. This is a design principle + structural system, not a copied silhouette only.

## Workflow — one variable per pass
1. **Scale pass:** keep Image 1 layout/camera/desert; regenerate only complexes behind towers at donor mega scale.
2. **Full-arc pass:** regenerate the ENTIRE curved arc to horizon — say "no low wall remaining"; partial arc = fail.
3. **Tower pass:** apply same DNA to foreground twin towers; keep arc/podium/roads/camera.
4. **Transfer pass:** move DNA to a new master (coastal): keep sea, roads, camera, layout; apply DNA to ALL towers foreground + full curved city behind.
5. **Surface pass:** replace desert 100% with glowing fiber-optic carpet + dense flowers; state "no sand visible".
6. **Colour pass:** recolour fibers to reference palette (neon green dominant streams, magenta/pink/orange/gold bands), max glow HSL; no UI/text from reference screenshot.
7. **Upscale:** Lanczos to 1440×2560, then 2160×3840 + UnsharpMask(2,80,3), JPEG q95. Label provenance honestly.

## Prompt Templates (English, ready to paste)
```
Keep Image 1 desert, foreground twin towers, podium, roads, camera exactly. Regenerate ENTIRE curved arc-wall complex behind towers, full length to horizon, at Image 2 mega scale: continuous tall towers along whole arc, no low wall remaining. No sea. Ultra photoreal 9:16, no text.
```
```
Merge 2 DNA. Image 1 layout/camera/scale keep. Regenerate entire curved city behind twin towers using Image 2 white twisted lattice DNA: flared branching bases, S waists, feather crowns, diagrid, green refuge bands. Rest unchanged. Ultra photoreal 9:16, no text.
```
```
Apply same DNA to foreground twin towers too: flared branching bases, S waists, feather crowns, diagrid, skybridge. Keep arc city, podium, roads, camera unchanged.
```
```
Master architect DNA merge: Image 1 coastal desert city layout, sea, roads, camera keep. Apply white twisted lattice DNA to ALL towers foreground and entire curved coastal city behind. Structural logic, no AI artifacts. Ultra photoreal 9:16, no text.
```
```
Keep towers, sea, city, roads, camera exactly. Transform ALL desert sand 100% into glowing fiber-optic carpet red/orange/gold flowing streams plus dense blooming flowers covering every dune, no sand visible, max glow HSL.
```
```
Keep first image towers/sea/city/camera. Recolour fiber-flower desert like second reference: neon green flowing fiber streams dominant, magenta/pink/orange/gold rainbow bands, max glow HSL x5, flowers remain. No text, no UI.
```

## QC Gates
- Arc regenerated full length to horizon, not only near towers.
- Foreground twins and arc share one DNA; skybridge present; crowns feathered, bases flared.
- Master geography unchanged: sea side, road curve, camera angle, podium.
- Surface pass: zero sand patches; fibers flow along dune contours; flowers dense.
- No text/logo/watermark/UI; check corners and reference-screenshot artefacts.
- Scale check before lock: tower height vs arc blocks vs road width consistent; wrong scale = gate fail.
- Concept visualisation only — NOT FOR CONSTRUCTION; dimensions INF/TBD DO NOT LOCK.

## Failure Modes
- Model regenerates only near towers → repeat with "ENTIRE ... to horizon, no low wall remaining".
- DNA applied to arc but not twins (or reverse) → separate explicit pass.
- Sand remains in patches → "100% ... no sand visible", inspect foreground dunes.
- Reference UI/text leaks → add "no text, no UI" and crop reference before sending.
- Calling Lanczos output native 4K → forbidden; state native size + upscale method.
