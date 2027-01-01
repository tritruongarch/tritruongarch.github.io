# ahp-splat-v2027.01.01-r1 — Twin Diagrid Eco-Towers 3DGS Release

- **Live Path:** `/releases/ahp-splat-v2027.01.01-r1/`
- **Status:** `CONCEPT ONLY — NOT FOR CONSTRUCTION · Dimensions TBD [UNVERIFIED — DO NOT LOCK]`
- **Separate Project Check:** `verdant-twin-towers-3dgs` is strictly segregated and NOT mixed.

## Asset Provenance (Honest Disclosure)

- **Source Drive Archive Requested:** `diagrid-full-combo-14view.zip` (`1tR7PcPui9tJOCCUmjxNmwgs0nZO5eER-`, `20,007,257` bytes, SHA-256 `100e96003e69cf270e06dc09f42a8974fa4e14523ce979adab85b0c76402bb0d`). Contains **15 still images** (5 exterior `EXT-*`, 10 interior `IMG01–IMG10`) and **no video clip**.
- **Supplemental Orbit Video (for COLMAP remediation & 18s MP4):** `diagrid-orbit-1440x2560-15s.mp4` (`1emSNHJylZRZq8yt0GaIzM3TdTLZTpG0D`, `57,207,498` bytes, SHA-256 `bc2ac2d6237683ff6a22dee4c809a291137f5d015c71b5463e08f287127b2029`).
- **Desktop 3DGS Asset (29.22 MiB SH3):** `../../assets/diagrid/a12k/twin-eco-diagrid.compressed.ply` — **existing A12k baseline** (`diagrid-A-12k-20261229.zip`, 12,000 steps, synthetic GLB base). **NOT newly retrained from the r1 Drive combo** because this VM is CPU-only (no CUDA GPU) and has no Colab runtime API / AWS credentials.
- **Mobile / First-View 3DGS Asset (7.76 MiB SH0, ≤ 8 MiB budget):** `./assets/twin-eco-diagrid-sh0.compressed.ply` (`8,141,348` bytes, SHA-256 `8cf9e2d3854a1d793ad5f9dd6e89e82f29c8918da12311dd5a0de124bef4e13b`), derived via `@playcanvas/splat-transform 3.13.1` (`-N -H 0`) from the existing A12k baseline above.
- **Sky / HDRI:** PolyHaven CC0 1.0 `kloofendal_48d_partly_cloudy_puresky_2k.jpg`.
- **Colab L4/T4 30k Training Notebook (ready to run):** Google Drive folder `ahp_v2027-01-01_r1_colab` (`1T6IajScPKNPthjP19kK3KkoQs77m6M2T`), notebook ID `1PMxa-YJlGBTda-H23byrQ0XPRKlhCeNR` (hard cap 25 CU, warn 20 CU, 7k & 30k checkpoints, `google.colab.runtime.unassign()` shutdown).

## Controls

- Drag to orbit · Right-drag / Shift+drag to pan · Scroll / pinch to zoom
- `1–6`: Camera presets (Hero, Front, Right, Rear, Left, Birdseye)
- `Space`: Toggle auto-orbit · `R`: Reset · `H`: Toggle HUD
- `?tier=mobile`: Forces 7.76 MiB SH0 tier · `?tier=desktop`: Full SH3 · `?fallback=1`: Static / 360° fallback
