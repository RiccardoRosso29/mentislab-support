"""Scarica un modello Poly Haven (CC0) in glTF 1k dentro data/polyhaven/<asset>/ (un file alla volta, niente di più)."""
import json, os, sys, urllib.request
asset = sys.argv[1]
out = os.environ.get('PH_DIR', os.path.join(os.path.dirname(__file__), '..', '..', 'data', 'polyhaven'))
files = json.load(urllib.request.urlopen(f'https://api.polyhaven.com/files/{asset}'))
g = files['gltf']['1k']['gltf']
os.makedirs(os.path.join(out, asset, 'textures'), exist_ok=True)
urllib.request.urlretrieve(g['url'], os.path.join(out, asset, f'{asset}.gltf'))
for path, f in g['include'].items():
    urllib.request.urlretrieve(f['url'], os.path.join(out, asset, path))
print('ok', asset)
