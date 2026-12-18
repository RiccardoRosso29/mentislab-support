"""Scarica un modello Poly Haven (CC0) in glTF 1k dentro data/polyhaven/<asset>/ (un file alla volta, niente di più)."""
import json, os, sys, urllib.request
asset = sys.argv[1]
# nome client generico (con quello predefinito di Python il sito risponde 403)
UA = {'User-Agent': 'cista-model-fetch/1.0'}
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA))
def save(url, path):
    with open(path, 'wb') as f:
        f.write(get(url).read())
out = os.environ.get('PH_DIR', os.path.join(os.path.dirname(__file__), '..', '..', 'data', 'polyhaven'))
files = json.load(get(f'https://api.polyhaven.com/files/{asset}'))
g = files['gltf']['1k']['gltf']
os.makedirs(os.path.join(out, asset, 'textures'), exist_ok=True)
save(g['url'], os.path.join(out, asset, f'{asset}.gltf'))
for path, f in g['include'].items():
    os.makedirs(os.path.dirname(os.path.join(out, asset, path)), exist_ok=True)
    save(f['url'], os.path.join(out, asset, path))
print('ok', asset)
