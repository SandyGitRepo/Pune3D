"""Tiny glTF 2.0 (GLB) writer for Pune3D place files. Float positions/normals/uvs, RGBA8 vertex colours,
uint32 indices, named materials, perspective cameras. Output is base64 text (the site's *.glb.txt format)."""
import json, struct, base64, math
import numpy as np


class Mesh:
    """Accumulates triangles per material. add(mat, pos[N,3], idx[M,3], uv[N,2]=None, col[N,4] 0..1=None)"""
    def __init__(self):
        self.parts = {}

    def add(self, mat, pos, idx, uv=None, col=None):
        pos = np.asarray(pos, np.float32).reshape(-1, 3)
        idx = np.asarray(idx, np.int64).reshape(-1, 3)
        n = len(pos)
        if n == 0 or len(idx) == 0:
            return
        uv = np.zeros((n, 2), np.float32) if uv is None else np.asarray(uv, np.float32).reshape(-1, 2)
        col = np.ones((n, 4), np.float32) if col is None else np.asarray(col, np.float32).reshape(-1, 4)
        p = self.parts.setdefault(mat, {"pos": [], "uv": [], "col": [], "idx": [], "n": 0})
        p["pos"].append(pos); p["uv"].append(uv); p["col"].append(col); p["idx"].append(idx + p["n"]); p["n"] += n

    def empty(self):
        return not self.parts


def _normals(pos, idx):
    nrm = np.zeros_like(pos)
    a, b, c = pos[idx[:, 0]], pos[idx[:, 1]], pos[idx[:, 2]]
    fn = np.cross(b - a, c - a)
    for k in range(3):
        np.add.at(nrm, idx[:, k], fn)
    l = np.linalg.norm(nrm, axis=1, keepdims=True); l[l == 0] = 1
    return (nrm / l).astype(np.float32)


def look_quat(eye, target):
    """Quaternion (x,y,z,w) rotating -Z to look from eye at target, +Y up."""
    f = np.array(target, float) - np.array(eye, float); f /= np.linalg.norm(f)
    up = np.array([0, 1.0, 0])
    r = np.cross(f, up); r /= max(np.linalg.norm(r), 1e-9)
    u = np.cross(r, f)
    m = np.array([r, u, -f]).T  # columns: x=r, y=u, z=-f
    t = m[0, 0] + m[1, 1] + m[2, 2]
    if t > 0:
        s = math.sqrt(t + 1) * 2; w = s / 4; x = (m[2, 1] - m[1, 2]) / s; y = (m[0, 2] - m[2, 0]) / s; z = (m[1, 0] - m[0, 1]) / s
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = math.sqrt(1 + m[0, 0] - m[1, 1] - m[2, 2]) * 2; w = (m[2, 1] - m[1, 2]) / s; x = s / 4; y = (m[0, 1] + m[1, 0]) / s; z = (m[0, 2] + m[2, 0]) / s
    elif m[1, 1] > m[2, 2]:
        s = math.sqrt(1 + m[1, 1] - m[0, 0] - m[2, 2]) * 2; w = (m[0, 2] - m[2, 0]) / s; x = (m[0, 1] + m[1, 0]) / s; y = s / 4; z = (m[1, 2] + m[2, 1]) / s
    else:
        s = math.sqrt(1 + m[2, 2] - m[0, 0] - m[1, 1]) * 2; w = (m[1, 0] - m[0, 1]) / s; x = (m[0, 2] + m[2, 0]) / s; y = (m[1, 2] + m[2, 1]) / s; z = s / 4
    return [float(x), float(y), float(z), float(w)]


def write_glb(path, nodes, materials):
    """nodes: list of dicts {name, mesh: Mesh|None, camera: {eye,target,yfov}|None}. materials: {name: gltf material dict}"""
    gl = {"asset": {"version": "2.0", "generator": "pune3d tools/newplace"}, "scenes": [{"nodes": []}], "scene": 0,
          "nodes": [], "meshes": [], "materials": [], "accessors": [], "bufferViews": [], "buffers": []}
    used = set(); ext = set()
    blob = bytearray()
    matix = {}

    def mat_index(name):
        if name not in matix:
            md = dict(materials.get(name, {"pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.9}}))
            md["name"] = name; md.setdefault("doubleSided", True)
            if "extensions" in md: ext.update(md["extensions"].keys())
            matix[name] = len(gl["materials"]); gl["materials"].append(md)
        return matix[name]

    def view(data, target=None):
        nonlocal blob
        while len(blob) % 4: blob += b"\0"
        off = len(blob); blob += data
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
        if target: bv["target"] = target
        gl["bufferViews"].append(bv); return len(gl["bufferViews"]) - 1

    def acc(arr, ctype, typ, target, normalized=False, minmax=False):
        bv = view(arr.tobytes(), target)
        a = {"bufferView": bv, "componentType": ctype, "count": int(arr.shape[0]), "type": typ}
        if normalized: a["normalized"] = True
        if minmax:
            a["min"] = [float(v) for v in arr.min(0)]; a["max"] = [float(v) for v in arr.max(0)]
        gl["accessors"].append(a); return len(gl["accessors"]) - 1

    for nd in nodes:
        node = {"name": nd["name"]}
        if nd.get("translation") is not None: node["translation"] = [float(v) for v in nd["translation"]]
        m = nd.get("mesh")
        if m is not None and not m.empty():
            prims = []
            for mat, p in m.parts.items():
                pos = np.concatenate(p["pos"]).astype(np.float32)
                idx = np.concatenate(p["idx"]).astype(np.uint32)
                uv = np.concatenate(p["uv"]).astype(np.float32)
                col = np.clip(np.concatenate(p["col"]) * 255 + 0.5, 0, 255).astype(np.uint8)
                nrm = _normals(pos, idx.astype(np.int64))
                prims.append({"attributes": {"POSITION": acc(pos, 5126, "VEC3", 34962, minmax=True),
                                             "NORMAL": acc(nrm, 5126, "VEC3", 34962),
                                             "TEXCOORD_0": acc(uv, 5126, "VEC2", 34962),
                                             "COLOR_0": acc(col, 5121, "VEC4", 34962, normalized=True)},
                              "indices": acc(idx.reshape(-1, 1), 5125, "SCALAR", 34963), "material": mat_index(mat)})
            gl["meshes"].append({"name": nd["name"], "primitives": prims}); node["mesh"] = len(gl["meshes"]) - 1
        c = nd.get("camera")
        if c:
            gl.setdefault("cameras", []).append({"type": "perspective", "perspective": {"yfov": c.get("yfov", 0.75), "znear": 0.1, "zfar": 20000, "aspectRatio": 1.7778}})
            node["camera"] = len(gl["cameras"]) - 1
            node["translation"] = [float(v) for v in c["eye"]]
            node["rotation"] = look_quat(c["eye"], c["target"])
        gl["nodes"].append(node); gl["scenes"][0]["nodes"].append(len(gl["nodes"]) - 1)
    while len(blob) % 4: blob += b"\0"
    gl["buffers"].append({"byteLength": len(blob)})
    if not gl["meshes"]: del gl["meshes"]
    if not gl["materials"]: del gl["materials"]
    if not gl["accessors"]: del gl["accessors"]; del gl["bufferViews"]; gl["buffers"] = []
    if ext: gl["extensionsUsed"] = sorted(ext)
    js = json.dumps(gl, separators=(",", ":")).encode()
    while len(js) % 4: js += b" "
    chunks = struct.pack("<II", len(js), 0x4E4F534A) + js
    if gl["buffers"]:
        chunks += struct.pack("<II", len(blob), 0x004E4942) + bytes(blob)
    out = struct.pack("<III", 0x46546C67, 2, 12 + len(chunks)) + chunks
    open(path, "wb").write(base64.b64encode(out))
    return len(out)
