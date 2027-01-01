"""Set the Pune3D release version everywhere it lives, in one step.

usage: python3 tools/release/set_version.py 51.0

Updates: index.html viewer.js?v= and version.js?v= (the on-screen label), viewer.js's import of
landmarks/dagdusheth_loader.js?v=, that loader's import of places_loader.js?v=, and writes version.txt
(version, build time in IST, git commit). Run it last, after all merges, then commit and zip.
"""
import re, subprocess, sys, datetime, pathlib
ver = sys.argv[1]
assert re.fullmatch(r"\d+\.\d+", ver), "version like 51.0"
d = pathlib.Path(__file__).resolve().parents[2] / "dist" / "pune-3d"
def sub(path, pat, rep, count=0):
    p = d / path; s = p.read_text(encoding="utf-8"); s2, n = re.subn(pat, rep, s, count=count)
    assert n, f"{pat} not found in {path}"; p.write_text(s2, encoding="utf-8")
sub("index.html", r'viewer\.js\?v=[0-9.]+', f"viewer.js?v={ver}")
idx = (d / "index.html").read_text(encoding="utf-8")
if "version.js?v=" in idx: sub("index.html", r'version\.js\?v=[0-9.]+', f"version.js?v={ver}")
else: sub("index.html", r'(<script type="module" src="viewer\.js\?v=[0-9.]+"></script>\n)', rf'\1<script type="module" src="version.js?v={ver}"></script>\n')
sub("viewer.js", r'landmarks/dagdusheth_loader\.js\?v=[0-9.]+', f"landmarks/dagdusheth_loader.js?v={ver}", 1)
sub("landmarks/dagdusheth_loader.js", r'places_loader\.js\?v=[0-9.]+', f"places_loader.js?v={ver}", 1)
ist = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5, minutes=30)))
commit = subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
(d / "version.txt").write_text(f"version={ver}\nbuilt={ist:%Y-%m-%d %H:%M} IST\ncommit={commit}\n", encoding="utf-8")
print((d / "version.txt").read_text())
