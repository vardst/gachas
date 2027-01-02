"""Turns 3D models of the figures (GLB, one mesh, one colour picture) into what the site loads.

    python3 scripts/figures.py <folder with <id>.glb> [id ...]

Writes public/figures/<id>.bin (the shape) and <id>.webp (the colours). Each figure is turned
to face you, stands in the middle and fits in a box 1.7 tall. Layout of the .bin, little endian:
two uint32 (corners, indices), the indices as uint16 padded to 4 bytes, then per corner
int16 x 4 position (/ 32767), int8 x 4 normal, uint16 x 2 place in the picture.
"""
import io, json, math, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).parent.parent / 'public' / 'figures'
# Degrees to turn a model that does not look towards +Z.
TURN = {
    **dict.fromkeys('vesper aria kestrel nocturne fern briar echo hollow iris lint mote quill plait knot'.split(), -90),
    'nib': -45, 'tessera': -145, 'drift': -55, 'glint': -55, 'ream': 35,
}
DTYPE = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def read(path):
    raw = path.read_bytes()
    n = struct.unpack_from('<I', raw, 12)[0]
    doc, blob = json.loads(raw[20:20 + n]), raw[28 + n:]

    def accessor(i):
        a = doc['accessors'][i]; v = doc['bufferViews'][a['bufferView']]
        t, w = np.dtype(DTYPE[a['componentType']]), WIDTH[a['type']]
        step = v.get('byteStride', t.itemsize * w); at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        out = np.ndarray((a['count'], w), t, blob, at, (step, t.itemsize)).astype('f8')
        if a.get('normalized'):
            out = np.maximum(out / np.iinfo(t).max, -1)
        return out

    parts = []

    def walk(i, m):
        node = doc['nodes'][i]
        if 'matrix' in node:
            local = np.array(node['matrix'], 'f8').reshape(4, 4).T
        else:
            x, y, z, w = node.get('rotation', [0, 0, 0, 1]); local = np.eye(4)
            r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
            local[:3, :3] = r * np.array(node.get('scale', [1, 1, 1])); local[:3, 3] = node.get('translation', [0, 0, 0])
        m = m @ local
        if 'mesh' in node:
            for p in doc['meshes'][node['mesh']]['primitives']:
                a = p['attributes']; uv = accessor(a['TEXCOORD_0'])
                pbr = doc['materials'][p['material']]['pbrMetallicRoughness']; tex = pbr['baseColorTexture']
                move = tex.get('extensions', {}).get('KHR_texture_transform')
                if move:
                    uv = uv * move.get('scale', [1, 1]) + move.get('offset', [0, 0])
                pos = accessor(a['POSITION']) @ m[:3, :3].T + m[:3, 3]
                nor = accessor(a['NORMAL']) @ np.linalg.inv(m[:3, :3])
                parts.append((pos, nor, uv, accessor(p['indices'])[:, 0].astype(int), tex['index']))
        for c in node.get('children', []):
            walk(c, m)

    for i in doc['scenes'][doc.get('scene', 0)]['nodes']:
        walk(i, np.eye(4))
    assert len({p[4] for p in parts}) == 1, 'one colour picture only'
    tex = doc['textures'][parts[0][4]]
    src = tex.get('source', tex.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))
    v = doc['bufferViews'][doc['images'][src]['bufferView']]
    image = Image.open(io.BytesIO(blob[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB')
    base = np.cumsum([0] + [len(p[0]) for p in parts])
    return (*(np.concatenate([p[k] for p in parts]) for k in range(3)), np.concatenate([p[3] + b for p, b in zip(parts, base)]), image)


def marble():
    """The orb is only a ball, so it needs no model."""
    n, pos, idx = 40, [], []
    for i in range(n + 1):
        for j in range(2 * n + 1):
            a, b = math.pi * i / n, math.pi * j / n
            pos.append((math.sin(a) * math.sin(b), math.cos(a), math.sin(a) * math.cos(b)))
    for i in range(n):
        for j in range(2 * n):
            a = i * (2 * n + 1) + j; b = a + 2 * n + 1
            idx += [a, b, a + 1, a + 1, b, b + 1]
    pos = np.array(pos); uv = np.array([(j / (2 * n), i / n) for i in range(n + 1) for j in range(2 * n + 1)])
    v, u = np.mgrid[0:512, 0:512] / 512
    a, b = math.pi * v, 2 * math.pi * u
    x, y, z = np.sin(a) * np.sin(b), np.cos(a), np.sin(a) * np.cos(b)
    twist = 2.2 * y + 0.5 * np.sin(2 * x + 1)
    band = np.cos(np.arctan2(x, z) - twist) * np.sin(a)
    k = np.clip((band - 0.72) * 9, 0, 1) * 0.75 + np.clip(0.06 - np.abs(band - 0.45), 0, 1) * 9 * 0.5
    c = np.array([96, 62, 168]) * (1 - k[..., None]) + np.array([164, 134, 220]) * k[..., None]
    return pos, pos, uv, np.array(idx), Image.fromarray(c.clip(0, 255).astype('u1')).filter(ImageFilter.GaussianBlur(1.2))


def save(id, pos, nor, uv, idx, image):
    a = math.radians(TURN.get(id, 0)); r = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
    pos, nor = pos @ r.T, nor @ r.T
    lo, hi = pos.min(0), pos.max(0)
    k = 1.25 / (hi[1] - lo[1]) if id == 'orb' else min(1.7 / (hi[1] - lo[1]), 1.9 / (hi[0] - lo[0]), 1.98 / (hi[2] - lo[2]))
    pos = (pos - (lo + hi) / 2) * k
    nor = nor / np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-9)
    assert np.abs(pos).max() <= 1 and len(pos) < 65536, (id, np.abs(pos).max(), len(pos))
    at = np.zeros((len(pos), 4), '<i2'); at[:, :3] = np.round(pos * 32767)
    no = np.zeros((len(pos), 4), 'i1'); no[:, :3] = np.round(nor * 127)
    ix = idx.astype('<u2').tobytes(); ix += b'\0' * (-len(ix) % 4)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f'{id}.bin').write_bytes(struct.pack('<2I', len(pos), len(idx)) + ix + at.tobytes() + no.tobytes() + np.round(np.clip(uv, 0, 1) * 65535).astype('<u2').tobytes())
    image.save(OUT / f'{id}.webp', quality=86, method=6)
    print(f'{id}: {len(idx) // 3} triangles, {(OUT / f"{id}.bin").stat().st_size // 1024} + {(OUT / f"{id}.webp").stat().st_size // 1024} KB, size {np.round((hi - lo) * k, 2)}')


if __name__ == '__main__':
    src = Path(sys.argv[1]); ids = sys.argv[2:] or sorted(p.stem for p in src.glob('*.glb')) + ['orb']
    for id in ids:
        save(id, *(marble() if id == 'orb' else read(src / f'{id}.glb')))
