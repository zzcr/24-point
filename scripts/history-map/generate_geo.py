#!/usr/bin/env python3
"""Generate compact history-map geo data from Natural Earth + Cliopatria.

Inputs (downloaded separately, never committed whole):
  --data-dir containing ne_50m_*.geojson and cliopatria.geojson.zip
Outputs TypeScript with quantized lon/lat rings (x100 ints).

Licences: Natural Earth is public domain. Cliopatria is CC BY 4.0
(Seshat Global History Databank); we ship a filtered, simplified subset
with attribution in the page and docs/history-map-data.md.
"""
import argparse, json, math, zipfile
from pathlib import Path

CHINA_BOX = (68.0, 14.0, 146.0, 58.0)   # lon0, lat0, lon1, lat1
WORLD_BOX = (-18.0, 2.0, 98.0, 58.0)

# node id -> [(cliopatria name, representative year, label, tone)]
CHINA_NODES = {
    "xia-shang-zhou": [("Xia Dynasty", -1700, "夏", "far"),
                       ("Shang Dynasty", -1200, "商", "ally"),
                       ("Zhou Dynasty", -900, "西周", "main")],
    "warring-states": [("Qin", -300, "秦", "rival"), ("Chu", -300, "楚", "far"),
                       ("Qi", -300, "齐", "main"), ("Yan", -300, "燕", "ally"),
                       ("Zhao", -300, "赵", "ally"), ("Wei", -300, "魏", "rival"),
                       ("Han", -300, "韩", "main")],
    "qin": [("Qin Dynasty", -215, "秦", "main")],
    "han": [("Han Dynasty", -100, "汉", "main")],
    "three-kingdoms": [("Cao Wei", 250, "魏", "main"), ("Shu Han", 250, "蜀", "rival"),
                       ("Eastern Wu", 250, "吴", "ally")],
    "sui-tang": [("Tang Dynasty", 660, "唐", "main")],
    "song": [("Southern Song", 1140, "南宋", "main"), ("Great Jin", 1140, "金", "rival"),
             ("Western Xia", 1140, "西夏", "ally")],
    "yuan": [("Yuan Dynasty", 1300, "元", "main")],
    "ming": [("Ming Dynasty", 1500, "明", "main")],
    "qing": [("Qing Dynasty", 1800, "清", "main")],
}
WORLD_NODES = {
    "egypt": [("New Kingdom of Egypt", -1300, "古埃及", "main")],
    "mesopotamia": [("Neo-Babylonian Empire", -580, "新巴比伦", "rival")],
    "india": [("Maurya Empire", -260, "孔雀王朝", "ally")],
    "greece": [("Greek City-States", -400, "希腊城邦", "far")],
    "rome": [("Roman Empire", 117, "罗马帝国", "main")],
}
RIVERS = {"Chang Jiang", "Yangtze", "Amur", "Liao", "Tarim", "Mekong", "Salween",
          "Irrawaddy Delta", "Brahmaputra", "Songhua", "Nile", "Albert Nile",
          "Victoria Nile", "Tigris", "Euphrates", "Indus", "Ganges", "Danube", "Rhine"}
# Yellow River is named differently across NE versions; match scalerank too.
def river_ok(p):
    n = p.get("name") or ""
    return n in RIVERS or "Yellow" in n or "Huang" in n or (p.get("scalerank", 99) <= 3)

def dp(points, tol):
    if len(points) <= 2: return points
    def perp(p, a, b):
        if a == b: return math.dist(p, a)
        t = max(0, min(1, ((p[0]-a[0])*(b[0]-a[0]) + (p[1]-a[1])*(b[1]-a[1])) /
                       ((b[0]-a[0])**2 + (b[1]-a[1])**2)))
        return math.dist(p, (a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1])))
    keep = [False]*len(points); keep[0] = keep[-1] = True
    stack = [(0, len(points)-1)]
    while stack:
        i, j = stack.pop()
        if j <= i+1: continue
        d, k = max((perp(points[m], points[i], points[j]), m) for m in range(i+1, j))
        if d > tol:
            keep[k] = True; stack += [(i, k), (k, j)]
    return [p for p, k in zip(points, keep) if k]

def ring_area(r):
    return abs(sum(r[i][0]*r[(i+1) % len(r)][1] - r[(i+1) % len(r)][0]*r[i][1]
                   for i in range(len(r))) / 2)

def in_box(pt, box, pad=2.0):
    return box[0]-pad <= pt[0] <= box[2]+pad and box[1]-pad <= pt[1] <= box[3]+pad

def clean_ring(ring, box, tol, min_area=0.02):
    pts = [(float(x), float(y)) for x, y in ring]
    if pts and pts[0] == pts[-1]: pts = pts[:-1]
    if len(pts) < 3 or not any(in_box(p, box) for p in pts): return None
    if ring_area(pts) < min_area: return None
    pts = dp(pts + [pts[0]], tol)[:-1]
    if len(pts) < 3: return None
    return [round(v*100) for p in pts for v in p]

def geom_rings(geom, box, tol, min_area=0.02):
    polys = []
    if geom["type"] == "Polygon": polys = [geom["coordinates"]]
    elif geom["type"] == "MultiPolygon": polys = geom["coordinates"]
    out = []
    for poly in polys:
        for ring in poly[:1]:  # outer ring only; holes negligible at this scale
            r = clean_ring(ring, box, tol, min_area)
            if r: out.append(r)
    return out

def geom_lines(geom, box, tol):
    lines = []
    if geom["type"] == "LineString": lines = [geom["coordinates"]]
    elif geom["type"] == "MultiLineString": lines = geom["coordinates"]
    out = []
    for line in lines:
        seg = []
        for pt in line + [None]:
            if pt is not None and in_box(pt, box, 0.5):
                seg.append((float(pt[0]), float(pt[1])))
            else:
                if len(seg) >= 2:
                    s = dp(seg, tol)
                    if len(s) >= 2: out.append([round(v*100) for p in s for v in p])
                seg = []
    return out

def load(data_dir, name):
    return json.loads((Path(data_dir)/name).read_text())

def build(data_dir, box, nodes, tol):
    with zipfile.ZipFile(Path(data_dir)/"cliopatria.geojson.zip") as z:
        clio = json.loads(z.read("cliopatria.geojson"))
    index = {}
    for f in clio["features"]:
        p = f["properties"]
        index.setdefault(p["Name"], []).append(f)
    regions = {}
    for node, picks in nodes.items():
        regs = []
        for name, year, label, tone in picks:
            hit = [f for f in index.get(name, [])
                   if f["properties"]["FromYear"] <= year <= f["properties"]["ToYear"]]
            if not hit: raise SystemExit(f"missing {name} @{year}")
            rings = geom_rings(hit[0]["geometry"], box, tol)
            regs.append({"label": label, "tone": tone, "rings": rings})
            print(node, label, name, year, "rings", len(rings),
                  "pts", sum(len(r)//2 for r in rings))
        regions[node] = regs
    land = []
    for f in load(data_dir, "ne_50m_land.geojson")["features"]:
        land += geom_rings(f["geometry"], box, tol, 0.05)
    coast = []
    for f in load(data_dir, "ne_50m_coastline.geojson")["features"]:
        coast += geom_lines(f["geometry"], box, tol)
    rivers = []
    for f in load(data_dir, "ne_50m_rivers_lake_centerlines.geojson")["features"]:
        if river_ok(f["properties"]):
            rivers += geom_lines(f["geometry"], box, tol)
    lakes = []
    for f in load(data_dir, "ne_50m_lakes.geojson")["features"]:
        if f["properties"].get("scalerank", 99) <= 4:
            lakes += geom_rings(f["geometry"], box, tol, 0.01)
    modern = []
    for f in load(data_dir, "ne_50m_admin_0_countries.geojson")["features"]:
        if f["properties"].get("NAME") == "China":
            modern = geom_rings(f["geometry"], box, tol, 0.05)
    print("land", len(land), "coast", len(coast), "rivers", len(rivers),
          "lakes", len(lakes), "modern", len(modern))
    return {"box": box, "land": land, "coast": coast, "rivers": rivers,
            "lakes": lakes, "modern": modern, "regions": regions}

def emit(path, const, payload):
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    Path(path).write_text(
        "// Generated by scripts/history-map/generate_geo.py — do not edit by hand.\n"
        "// Base: Natural Earth (public domain). Territories: Cliopatria subset\n"
        "// (CC BY 4.0, Seshat Global History Databank), filtered & simplified.\n"
        "// Coordinates are lon/lat degrees x100, flat [x,y,x,y...] rings/lines.\n"
        f"export const {const} = {body} as const;\n")
    print(path, len(body)//1024, "kB")

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir", required=True)
    ap.add_argument("--scope", choices=["china", "world"], required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    if a.scope == "china":
        emit(a.out, "CHINA_GEO", build(a.data_dir, CHINA_BOX, CHINA_NODES, 0.055))
    else:
        emit(a.out, "WORLD_GEO", build(a.data_dir, WORLD_BOX, WORLD_NODES, 0.07))
