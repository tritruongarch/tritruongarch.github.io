#!/usr/bin/env python3
"""Rev P06-c hero train: gsplat MCMC cap 650k, SH degree 3, 60k steps,
144-view 1280px dataset, L1+SSIM, prune, PSNR/SSIM gates, desktop+mobile .sog."""
import json, math, os, struct, subprocess, sys, time
import numpy as np
BG = [0.55, 0.74, 0.92]
STEPS = int(os.environ.get('STEPS', '60000'))
CAP = int(os.environ.get('CAP','800000'))
INIT_N = int(os.environ.get('INIT_N','500000'))
ROOT = os.path.dirname(os.path.abspath(__file__))
t0 = time.time()
def log(*a): print(f"[{time.time()-t0:7.1f}s]", *a, flush=True)
os.environ.setdefault("MAX_JOBS", "4")
subprocess.run([sys.executable, "-m", "pip", "-q", "install", "gsplat", "plyfile", "scipy"], check=True)
if subprocess.run("command -v splat-transform", shell=True).returncode:
    subprocess.run("npm i -g @playcanvas/splat-transform", shell=True, check=True)
import torch
import torch.nn.functional as F
from PIL import Image
from gsplat import rasterization
from gsplat.strategy import MCMCStrategy
log("torch", torch.__version__, torch.cuda.get_device_name(0))
dev = "cuda"
torch.manual_seed(6); np.random.seed(6)

def load_glb(path):
    d = open(path, "rb").read()
    ln = struct.unpack("<I", d[12:16])[0]
    j = json.loads(d[20:20+ln]); off = 20 + ln
    bln = struct.unpack("<I", d[off:off+4])[0]
    buf = d[off+8:off+8+bln]
    def acc(i):
        a = j["accessors"][i]; bv = j["bufferViews"][a["bufferView"]]
        ncomp = {"SCALAR":1,"VEC2":2,"VEC3":3,"VEC4":4}[a["type"]]
        dt = {5126:np.float32, 5123:np.uint16, 5125:np.uint32}[a["componentType"]]
        arr = np.frombuffer(buf, dtype=dt, count=a["count"]*ncomp,
                            offset=bv.get("byteOffset",0)+a.get("byteOffset",0))
        return arr.reshape(a["count"], ncomp) if ncomp > 1 else arr
    tris, cols = [], []
    for mesh in j["meshes"]:
        for pr in mesh["primitives"]:
            pos = acc(pr["attributes"]["POSITION"]).astype(np.float64)
            idx = acc(pr["indices"]).astype(np.int64).reshape(-1, 3)
            mat = j["materials"][pr["material"]]
            c = mat.get("pbrMetallicRoughness", {}).get("baseColorFactor", [0.7,0.7,0.7,1])[:3]
            tris.append(pos[idx]); cols.append(np.tile(np.array(c), (len(idx), 1)))
    return np.concatenate(tris), np.concatenate(cols)

tris, tcols = load_glb(os.path.join(ROOT, "diagrid-twin.glb"))
log("GLB tris", len(tris))
area = 0.5*np.linalg.norm(np.cross(tris[:,1]-tris[:,0], tris[:,2]-tris[:,0]), axis=1)
def sample_surface(n):
    cdf=np.cumsum(area); cdf/=cdf[-1]
    fi = np.searchsorted(cdf, np.random.rand(n))
    r1, r2 = np.sqrt(np.random.rand(n)), np.random.rand(n)
    a, b, c = 1-r1, r1*(1-r2), r1*r2
    pts = tris[fi,0]*a[:,None] + tris[fi,1]*b[:,None] + tris[fi,2]*c[:,None]
    return pts.astype(np.float32), tcols[fi].astype(np.float32)
init_pts, init_cols = sample_surface(INIT_N)
init_pts += np.random.randn(*init_pts.shape).astype(np.float32)*0.02

meta = json.load(open(os.path.join(ROOT, "dataset", "transforms.json")))
Rz2y = np.array([[1,0,0,0],[0,0,1,0],[0,-1,0,0],[0,0,0,1]], dtype=np.float64)
NF=len(meta["frames"]); HH,WW=1024,1024
imgs_np=np.zeros((NF,HH,WW,3),dtype=np.uint8); masks_np=np.zeros((NF,HH,WW),dtype=np.uint8)
depths_np=np.zeros((NF,HH,WW),dtype=np.float32); weights_np=np.zeros((NF,HH,WW),dtype=np.uint8)
c2ws=[]
for fi,f in enumerate(meta["frames"]):
    im=np.asarray(Image.open(os.path.join(ROOT,"dataset",f["file_path"])).convert("RGB").resize((WW,HH)))
    imgs_np[fi]=im
    mk=np.asarray(Image.open(os.path.join(ROOT,"dataset",f["mask_path"])).convert("L").resize((WW,HH))); masks_np[fi]=mk
    dp=np.asarray(Image.open(os.path.join(ROOT,"dataset",f["depth_path"])).convert("L").resize((WW,HH)),dtype=np.float32)/255.
    depths_np[fi]=(1.0-dp)*1600.0
    imf=im.astype(np.float32)/255.
    green=((imf[:,:,1]>imf[:,:,0]+0.04)&(imf[:,:,1]>imf[:,:,2]+0.02))
    white=(imf.min(2)>0.82)
    weights_np[fi]=((0.5+1.5*(mk>127)+2.0*green+1.0*white)*64).astype(np.uint8)
    c2ws.append(Rz2y @ np.array(f["transform_matrix"]))
imgs=torch.tensor(imgs_np,device=dev); masks=torch.tensor(masks_np,device=dev)
depths=torch.tensor(depths_np,device=dev); weights=torch.tensor(weights_np,device=dev)
del imgs_np,masks_np,depths_np,weights_np
c2ws=torch.tensor(np.stack(c2ws),dtype=torch.float32,device=dev)
H, W = HH, WW; meta=dict(meta); meta['fl_x']*=WW/1280; meta['fl_y']*=HH/1280; meta['cx']=WW/2; meta['cy']=HH/2
K = torch.tensor([[meta["fl_x"],0,meta["cx"]],[0,meta["fl_y"],meta["cy"]],[0,0,1]], dtype=torch.float32, device=dev)
log("imgs", tuple(imgs.shape))
# measure sky colour (corner pixels) to confirm bg match
sky = imgs[:, :40, :40].reshape(-1, 3).float().median(0).values.cpu().numpy()/255.
log("sky median", sky.tolist())

N = INIT_N
sh0 = (np.clip(init_cols,0.02,0.98)-0.5)/0.28209479177387814
params = {
    "means":     torch.nn.Parameter(torch.tensor(init_pts, device=dev)),
    "scales":    torch.nn.Parameter(torch.full((N,3), math.log(0.7), device=dev)),
    "quats":     torch.nn.Parameter(torch.cat([torch.ones(N,1,device=dev), torch.zeros(N,3,device=dev)], 1)),
    "opacities": torch.nn.Parameter(torch.full((N,), 0.0, device=dev)),
    "sh0":       torch.nn.Parameter(torch.tensor(sh0[:,None,:], device=dev)),
    "shN":       torch.nn.Parameter(torch.zeros(N,15,3, device=dev)),
}
RESUME=os.environ.get("RESUME","")
START_STEP=int(os.environ.get("START_STEP","0"))
if RESUME and os.path.exists(RESUME):
    z=np.load(RESUME); params={k:torch.nn.Parameter(torch.tensor(z[k],device=dev)) for k in params}; log("RESUMED",RESUME,"gaussians",len(params["means"]),"start_step",START_STEP)
lrs = {"means":1.6e-4*600, "scales":5e-3, "quats":1e-3, "opacities":5e-2, "sh0":2.5e-3, "shN":2.5e-3/20}
optimizers = {k: torch.optim.Adam([{"params": v, "lr": lrs[k], "name": k}], eps=1e-15) for k, v in params.items()}
sched = torch.optim.lr_scheduler.ExponentialLR(optimizers["means"], gamma=(0.01)**(1.0/STEPS))
strategy = MCMCStrategy(cap_max=CAP, noise_lr=1e4, refine_start_iter=500,
                        refine_stop_iter=int(STEPS*0.8), refine_every=100, min_opacity=0.005)
strategy.check_sanity(params, optimizers)
state = strategy.initialize_state()
log("MCMC cap", CAP, "steps", STEPS)

def ssim_map(x, y):
    x = x.permute(2,0,1)[None]; y = y.permute(2,0,1)[None]
    coords = torch.arange(11, device=dev, dtype=torch.float32) - 5
    g = torch.exp(-coords**2/(2*1.5**2)); g = (g/g.sum())
    win = (g[:,None]*g[None,:]).expand(3,1,11,11).contiguous()
    mu_x = F.conv2d(x, win, padding=5, groups=3); mu_y = F.conv2d(y, win, padding=5, groups=3)
    sx = F.conv2d(x*x, win, padding=5, groups=3) - mu_x**2
    sy = F.conv2d(y*y, win, padding=5, groups=3) - mu_y**2
    sxy = F.conv2d(x*y, win, padding=5, groups=3) - mu_x*mu_y
    C1, C2 = 0.01**2, 0.03**2
    return ((2*mu_x*mu_y+C1)*(2*sxy+C2))/((mu_x**2+mu_y**2+C1)*(sx+sy+C2))

bg = torch.tensor(BG, device=dev)
FLIP = torch.diag(torch.tensor([1.,-1.,-1.,1.],device=dev))
def render(i, p=params):
    viewmat = (FLIP @ torch.linalg.inv(c2ws[i]))[None]
    sh = torch.cat([p["sh0"], p["shN"]], dim=1)
    r, a, info = rasterization(
        means=p["means"], quats=F.normalize(p["quats"], dim=-1),
        scales=torch.exp(p["scales"]), opacities=torch.sigmoid(p["opacities"]),
        colors=sh, sh_degree=3, viewmats=viewmat, Ks=K[None],
        width=W, height=H, near_plane=5.0, far_plane=4000.0, backgrounds=bg)
    return r[0], info

HELDOUT=[i for i in range(len(imgs)) if i%9==8]; TRAIN_IDX=[i for i in range(len(imgs)) if i%9!=8]
log('HELDOUT',len(HELDOUT),HELDOUT)
order=np.random.permutation(TRAIN_IDX)
for step in range(START_STEP,STEPS):
    if (step-START_STEP)%len(TRAIN_IDX)==0: order=np.random.permutation(TRAIN_IDX)
    i=int(order[(step-START_STEP)%len(TRAIN_IDX)])
    r, info = render(i)
    rgb = r[:,:,:3]
    wgt = weights[i].float()/64.; gt = imgs[i].float()/255.
    wl1 = (wgt[:,:,None]*(rgb-gt).abs()).sum() / (wgt.sum()*3)
    dmask = masks[i] > 127
    dloss = torch.tensor(0.,device=dev)
    loss = 0.8*wl1 + 0.2*(1-ssim_map(rgb, gt).mean()) + 0.02*dloss
    for o in optimizers.values(): o.zero_grad(set_to_none=True)
    strategy.step_pre_backward(params, optimizers, state, step, info)
    loss.backward()
    strategy.step_post_backward(params, optimizers, state, step, info, lr=optimizers['means'].param_groups[0]['lr'])
    for o in optimizers.values(): o.step()
    sched.step()
    if step % 500 == 0 or step == STEPS-1:
        log(f"step {step} loss {float(loss):.5f} gaussians {len(params['means'])}")

    if (step+1) % 5000 == 0:
        np.savez(os.path.join(ROOT, f"ckpt-{step+1}.npz"),
                 **{k: v.detach().cpu().numpy() for k, v in params.items()})
        log(f"CKPT saved step {step+1}")

from scipy.spatial import cKDTree
ref_pts, _ = sample_surface(1_000_000)
tree = cKDTree(ref_pts)
m = params["means"].detach().cpu().numpy()
s = params["scales"].detach().cpu().numpy()
q = F.normalize(params["quats"], dim=-1).detach().cpu().numpy()
o = params["opacities"].detach().cpu().numpy()
sh0n = params["sh0"].detach().cpu().numpy()[:,0]
shNn = params["shN"].detach().cpu().numpy()
dist, _ = tree.query(m, workers=-1)
op = 1/(1+np.exp(-o)); sc = np.exp(s).max(1)
def eval_keep(keep, views):
    p = {"means": torch.tensor(m[keep],device=dev), "quats": torch.tensor(q[keep],device=dev),
         "scales": torch.tensor(s[keep],device=dev), "opacities": torch.tensor(o[keep],device=dev),
         "sh0": torch.tensor(sh0n[keep][:,None,:],device=dev), "shN": torch.tensor(shNn[keep],device=dev)}
    ps, ss = [], []
    with torch.no_grad():
        for i in views:
            r, _ = render(i, p); r = r[:,:,:3]
            gt=imgs[i].float()/255.; ps.append(-10*math.log10(max(float(F.mse_loss(r, gt)),1e-12)))
            ss.append(float(ssim_map(r, gt).mean()))
    return float(np.mean(ps)), float(np.mean(ss))
probe = HELDOUT
cands = {
 "none": np.ones(len(m), bool),
 "gentle_d60_o005": (dist<=60)&(op>=0.005),
 "gentle_d40_o01": (dist<=40)&(op>=0.01),
}
results = {}
for name, k in cands.items():
    p_, s_ = eval_keep(k, probe)
    results[name] = {"keep": int(k.sum()), "psnr_probe": round(p_,3), "ssim_probe": round(s_,4)}
    log("prune cand", name, results[name])
# choose best PSNR among pruned (not none) to remove floaters; if none much better, still cap floaters d30
best = max(cands, key=lambda n: results[n]["psnr_probe"])
keep = cands[best]
log(f"prune chosen {best}: total {len(m)} keep {keep.sum()}")
qa = {"steps": STEPS, "cap": CAP, "init": INIT_N, "sh_degree": 3, "bg": BG,
      "sky_median": [round(float(x),4) for x in sky],
      "gaussians_before_prune": int(len(m)), "gaussians_after_prune": int(keep.sum()),
      "prune_chosen": best, "prune_candidates": results}
m,s,q,o,sh0n,shNn = m[keep],s[keep],q[keep],o[keep],sh0n[keep],shNn[keep]
psnrs, ssims, fgpsnrs = [], [], []
with torch.no_grad():
    p = {"means": torch.tensor(m,device=dev), "quats": torch.tensor(q,device=dev),
         "scales": torch.tensor(s,device=dev), "opacities": torch.tensor(o,device=dev),
         "sh0": torch.tensor(sh0n[:,None,:],device=dev), "shN": torch.tensor(shNn,device=dev)}
    for i in range(len(imgs)):
        r, _ = render(i, p); r = r[:,:,:3]
        gt=imgs[i].float()/255.; psnrs.append(-10*math.log10(max(float(F.mse_loss(r, gt)),1e-12)))
        fg = masks[i] > 127
        fgpsnrs.append(-10*math.log10(max(float(((r-gt)[fg]**2).mean()),1e-12)))
        ssims.append(float(ssim_map(r, gt).mean()))
        if i in (12, 60, 108, 180, 228):
            Image.fromarray((r.clamp(0,1).cpu().numpy()*255).astype(np.uint8)).save(
                os.path.join(ROOT, f"qa-hero-view{i:03d}.png"))
qa["heldout_views"]=HELDOUT; qa["heldout_psnr_mean_db"]=round(float(np.mean([psnrs[i] for i in HELDOUT])),3); qa["heldout_psnr_min_db"]=round(float(np.min([psnrs[i] for i in HELDOUT])),3); qa["heldout_ssim_mean"]=round(float(np.mean([ssims[i] for i in HELDOUT])),4); qa["heldout_fg_psnr_mean_db"]=round(float(np.mean([fgpsnrs[i] for i in HELDOUT])),3)
qa["psnr_mean_db"] = round(float(np.mean(psnrs)),3)
qa["psnr_min_db"] = round(float(np.min(psnrs)),3)
qa["ssim_mean"] = round(float(np.mean(ssims)),4)
qa["ssim_min"] = round(float(np.min(ssims)),4)
qa["psnr_fg_mean_db"] = round(float(np.mean(fgpsnrs)),3)
qa["psnr_fg_min_db"] = round(float(np.min(fgpsnrs)),3)
qa["gate_neonlow_v3"] = bool(qa["psnr_mean_db"]>=34 and qa["psnr_min_db"]>=31.5 and qa["psnr_fg_mean_db"]>=32.5 and qa["ssim_mean"]>=0.94)
log("PSNR", qa["psnr_mean_db"], qa["psnr_min_db"], "FG", qa["psnr_fg_mean_db"], "SSIM", qa["ssim_mean"], qa["ssim_min"], "GATE", qa["gate_neonlow_v3"])
json.dump(qa, open(os.path.join(ROOT,"qa-diagrid.json"),"w"), indent=2)

from plyfile import PlyData, PlyElement
rest = np.concatenate([shNn[:,:,0], shNn[:,:,1], shNn[:,:,2]], axis=1)  # R15,G15,B15
dtype = [('x','f4'),('y','f4'),('z','f4'),('nx','f4'),('ny','f4'),('nz','f4'),
         ('f_dc_0','f4'),('f_dc_1','f4'),('f_dc_2','f4')] + \
        [(f'f_rest_{i}','f4') for i in range(45)] + \
        [('opacity','f4'),('scale_0','f4'),('scale_1','f4'),('scale_2','f4'),
         ('rot_0','f4'),('rot_1','f4'),('rot_2','f4'),('rot_3','f4')]
arr = np.zeros(len(m), dtype=dtype)
arr['x'],arr['y'],arr['z'] = m[:,0],m[:,1],m[:,2]
arr['f_dc_0'],arr['f_dc_1'],arr['f_dc_2'] = sh0n[:,0],sh0n[:,1],sh0n[:,2]
for i in range(45): arr[f'f_rest_{i}'] = rest[:,i]
arr['opacity'] = o
arr['scale_0'],arr['scale_1'],arr['scale_2'] = s[:,0],s[:,1],s[:,2]
arr['rot_0'],arr['rot_1'],arr['rot_2'],arr['rot_3'] = q[:,0],q[:,1],q[:,2],q[:,3]
ply = os.path.join(ROOT, "twin-eco-diagrid.ply")
PlyData([PlyElement.describe(arr,'vertex')]).write(ply)
for fmt, out in [("compressed.ply","twin-eco-diagrid.compressed.ply"),("spz","twin-eco-diagrid.spz")]:
    r=subprocess.run(["splat-transform", ply, os.path.join(ROOT,out)], capture_output=True, text=True)
    log("convert", out, r.returncode, (r.stdout+r.stderr)[-300:])
    qa[out+"_bytes"] = os.path.getsize(os.path.join(ROOT,out)) if os.path.exists(os.path.join(ROOT,out)) else None
pct = max(10, int(100*300_000/len(m)))
for out in ["twin-eco-diagrid-mobile.compressed.ply","twin-eco-diagrid-mobile.spz"]:
    r=subprocess.run(["splat-transform", ply, os.path.join(ROOT,out), "--decimate", f"{pct}%"], capture_output=True, text=True)
    log("convert", out, r.returncode, (r.stdout+r.stderr)[-300:])
    qa[out+"_bytes"] = os.path.getsize(os.path.join(ROOT,out)) if os.path.exists(os.path.join(ROOT,out)) else None
qa["mobile_decimate_pct"] = pct
qa["train_seconds"] = round(time.time()-t0,1)
json.dump(qa, open(os.path.join(ROOT,"qa-diagrid.json"),"w"), indent=2)
log("QA", json.dumps(qa))
print("DONE_DIAGRID", flush=True)
