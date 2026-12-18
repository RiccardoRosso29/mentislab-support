"""
Prepara i modelli Poly Haven (CC0) per l'app: geometria quantizzata, parti per materiale, zone di stiramento.

  1. scarica il modello in glTF 1k:  python3 scripts/models/fetch.py <asset>   (finisce in data/polyhaven/)
  2. aggiungi il modello a MODELS qui sotto, con la regola che divide le sue parti:
       body = struttura (materiale principale del mobile), front = ante, piani, imbottiture, detail = gambe, maniglie
  3. python3 scripts/models/bake.py  -> src/assets/models/<id>/{mesh.bin, meta.json, nor<k>.jpg, arm<k>.jpg}
  4. collega il modello ai tipi di mobile in src/model3d/meshModels.ts (RULES)
"""
import json, os
from common import *

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'assets', 'models')


def grey(n):
    c = n['col']
    return (c.max(1) - c.min(1)) < 22


# parts(n, lum, cy) -> nome della parte per ogni triangolo della primitiva n (cy = altezza del triangolo, cm)
MODELS = {
    'table': dict(src='wooden_table_02', author='Serhii Khromov', parts=lambda n, lum, cy: np.full(len(lum), 'body')),
    'chair': dict(src='dining_chair_02', author='James Ray Cock', parts=lambda n, lum, cy: np.where(lum < 15, 'detail', 'front')),
    'cabinet': dict(
        src='modern_wooden_cabinet',
        author='Patrik Pangerl',
        parts=lambda n, lum, cy: np.where(lum > 80, 'front', 'body') if 'door' in n['name'] else np.where((cy < 15) & (lum < 14), 'detail', 'body'),
    ),
    # tavolino: il lato lungo del modello è in profondità, si gira di 90°
    'coffee': dict(src='modern_coffee_table_01', author='Amin', rot=90, parts=lambda n, lum, cy: np.where(grey(n) & (cy > 30), 'front', 'body')),
    'armchair': dict(src='modern_arm_chair_01', author='Vibrant Nordic', parts=lambda n, lum, cy: np.full(len(lum), 'front' if 'pillow' in n['mat'] else 'detail')),
    'nightstand': dict(src='side_table_01', author='James Ray Cock', parts=lambda n, lum, cy: np.full(len(lum), 'body')),
    'stool': dict(src='metal_stool_02', author='Ulan Cabanilla', parts=lambda n, lum, cy: np.where((cy > 37) & (lum > 55), 'body', 'detail')),
    # lampadario: si allunga solo lo stelo (paralume e rosone restano uguali)
    'pendant': dict(src='modern_ceiling_lamp_01', author='James Ray Cock', zones={1: [[0, 32, 0], [32, 88, 1], [88, 95.16, 0]]}, parts=lambda n, lum, cy: np.full(len(lum), 'body' if n['mat'] == 'modern_ceiling_lamp_01' else 'front')),
}


def clean(z, size):
    # tratti da stirare troppo corti (sbalzi del piano, bordi): restano fissi
    out = []
    for a, b, s in z:
        if s and (b - a) < max(3, 0.08 * size):
            s = 0
        if out and out[-1][2] == s:
            out[-1][1] = b
        else:
            out.append([a, b, s])
    return out


credits = {}
for model, cfg in MODELS.items():
    a = cfg['src']
    ns = load(a, cfg.get('rot', 0))
    if model == 'cabinet':
        for n in ns:
            if 'door' in n['name']:
                # anta a serranda: si tiene solo la parte piatta davanti (la coda curva che rientra nel mobile no)
                keep = n['P'][n['I']][:, :, 2].min(1) > 19
                n['I'] = n['I'][keep]
                n['lum'] = n['lum'][keep]
                n['col'] = n['col'][keep]
        ns = [n for n in ns if not n['name'].endswith('door_r')]  # le ante si ripetono partendo da quella sinistra
    allP = np.concatenate([n['P'][np.unique(n['I'])] for n in ns])
    mn = allP.min(0)
    mx = allP.max(0)
    c = np.array([(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2])
    for n in ns:
        n['P'] = n['P'] - c
    size = mx - mn
    blobs = []
    off = 0

    def add(b):
        global off
        pad = (-len(b)) % 4
        blobs.append(b + b'\0' * pad)
        o = off
        off += len(b) + pad
        return o

    # zone: dalla struttura (le ante della credenza si ripetono, non si stirano)
    zsrc = [n for n in ns if 'door' not in n['name']]
    zP = np.concatenate([n['P'] for n in zsrc])
    zI = []
    k = 0
    for n in zsrc:
        zI.append(n['I'] + k)
        k += len(n['P'])
    zI = np.concatenate(zI)
    zon = []
    for ax in range(3):
        z = clean(zones(zP, zI, ax, 6), size[ax])
        if ax in cfg.get('zones', {}):
            z = cfg['zones'][ax]
        zon.append(z if any(s for *_, s in z) else [])
    texsets = []
    groups = []
    for n in ns:
        key = (n['tex']['nor'], n['tex']['arm'])
        if key not in texsets:
            texsets.append(key)
        cy = n['P'][n['I']][:, :, 1].mean(1)
        parts = cfg['parts'](n, n['lum'], cy)
        for part in sorted(set(parts)):
            tri = n['I'][parts == part]
            used = np.unique(tri)
            remap = -np.ones(len(n['P']), dtype=np.int64)
            remap[used] = np.arange(len(used))
            P = n['P'][used]
            N = n['N'][used]
            UV = n['UV'][used]
            I = remap[tri].astype(np.uint32 if len(used) > 65535 else np.uint16)
            q0 = P.min(0)
            q1 = P.max(0)
            q = np.round((P - q0) / np.maximum(q1 - q0, 1e-6) * 65535).astype(np.uint16)
            nn = np.round(np.clip(N / np.linalg.norm(N, axis=1, keepdims=True), -1, 1) * 127).astype(np.int8)
            nn = np.concatenate([nn, np.zeros((len(nn), 1), np.int8)], 1)
            uv = np.round(np.clip(np.mod(UV, 1.0000001), 0, 1) * 65535).astype(np.uint16)
            groups.append(
                dict(
                    node='door' if 'door' in n['name'] else 'body',
                    part=str(part),
                    tex=texsets.index(key),
                    v=int(len(used)),
                    i=int(I.size),
                    big=bool(len(used) > 65535),
                    q0=[round(float(x), 3) for x in q0],
                    q1=[round(float(x), 3) for x in q1],
                    pos=add(q.tobytes()),
                    nor=add(nn.tobytes()),
                    uv=add(uv.tobytes()),
                    idx=add(I.ravel().tobytes()),
                )
            )
    d = f'{OUT}/{model}'
    os.makedirs(d, exist_ok=True)
    for f in os.listdir(d):
        os.remove(os.path.join(d, f))
    open(f'{d}/mesh.bin', 'wb').write(b''.join(blobs))
    meta = dict(src=a, size=[round(float(x), 2) for x in size], zones=zon, groups=groups, tex=len(texsets))
    if model == 'cabinet':
        dl = [n for n in ns if n['name'].endswith('door_l')][0]
        dx = (dl['P'][np.unique(dl['I'])])[:, 0]
        meta['doors'] = dict(x0=-120.0, x1=120.0, gap=1.0, dx0=round(float(dx.min()), 2), dw=round(float(dx.max() - dx.min()), 2))
    json.dump(meta, open(f'{d}/meta.json', 'w'), separators=(',', ':'))
    for k, (nor, arm) in enumerate(texsets):
        for name, u in (('nor', nor), ('arm', arm)):
            im = Image.open(f'{PH}/{a}/{u}').convert('RGB') if u else Image.new('RGB', (4, 4), (128, 128, 255) if name == 'nor' else (255, 255, 255))
            im.resize((512, 512), Image.LANCZOS).save(f'{d}/{name}{k}.jpg', quality=85)
    credits[model] = dict(asset=a, url=f'https://polyhaven.com/a/{a}', author=cfg['author'], license='CC0')
    print(model, 'size', meta['size'], 'groups', [(g['node'], g['part'], g['v']) for g in groups], 'zones', [len(z) for z in zon], os.path.getsize(f'{d}/mesh.bin'))
json.dump(credits, open(f'{OUT}/credits.json', 'w'), indent=1)
