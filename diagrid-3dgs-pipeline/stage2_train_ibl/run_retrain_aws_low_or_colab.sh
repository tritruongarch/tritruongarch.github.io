#!/usr/bin/env bash
# Stage 2 Retrain Recipe — AWS Low (g4dn.xlarge spot) OR Google Colab T4 Free
# Twin Diagrid Eco-Towers · Photoreal 3DGS (Brush vs gsplat, SH3 vs SH0, IBL on/off)
# DO NOT RUN ON CPU-ONLY VM. Requires CUDA GPU (T4 16GB or better).
set -euo pipefail

echo "=== CHECK GPU ==="
nvidia-smi

echo "=== CHECK POLYHAVEN CC0 HDRI & CMGEN ==="
HDR="assets/diagrid/ibl/kloofendal_48d_partly_cloudy_puresky_1k.hdr"
test -f "$HDR" || { echo "Missing $HDR"; exit 1; }
if command -v cmgen >/dev/null 2>&1; then
  mkdir -p ibl_ktx
  cmgen --format=ktx --deploy=ibl_ktx --size=256 --extract-blur=0.05 "$HDR"
else
  echo "WARN: cmgen not installed — install Google Filament tools release for .ktx IBL export."
fi

echo "=== ISOLATED A/B RUNS (ONE VARIABLE PER RUN, SAME dataset/transforms.json, seed=6) ==="
# Run A1: gsplat SH3 baseline (no IBL tint change)
#   STEPS=30000 CAP=650000 SH_DEGREE=3 SEED=6 python3 diagrid-3dgs-pipeline/stage2_train_ibl/train_diag.py
# Run A2: gsplat SH0 ablation (change ONLY sh_degree 3 -> 0)
#   STEPS=30000 CAP=650000 SH_DEGREE=0 SEED=6 python3 diagrid-3dgs-pipeline/stage2_train_ibl/train_diag.py
# Run B1: Brush CLI comparison (if installed)
#   brush dataset/ --total-steps 30000 --sh-degree 3 --export-path out_brush/
# Export .compressed.ply, .spz, and .sog (two-step for --decimate mobile!)
#   npx -y @playcanvas/splat-transform twin-eco-diagrid.ply twin-eco-diagrid.compressed.ply
#   npx -y @playcanvas/splat-transform twin-eco-diagrid.ply twin-eco-diagrid.spz
#   npx -y @playcanvas/splat-transform twin-eco-diagrid.ply twin-eco-diagrid-mobile.ply --decimate 60%
#   npx -y @playcanvas/splat-transform twin-eco-diagrid-mobile.ply twin-eco-diagrid-mobile.compressed.ply
#   npx -y @playcanvas/splat-transform twin-eco-diagrid.ply twin-eco-diagrid.sog
echo "RECIPE READY — see diagrid-3dgs-pipeline/stage2_train_ibl/STAGE2_TRAIN_IBL_REPORT.json"
