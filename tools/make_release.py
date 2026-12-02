"""Package Math Master Coach for GitHub Pages (or any static host).

Copies only the files the app needs into release/math-master-coach-site/ and zips them to
release/math-master-coach-site.zip. Run from the math-master-coach folder:

    python3 tools/make_release.py
"""
import pathlib
import re
import shutil
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "release" / "math-master-coach-site"
ZIP = ROOT / "release" / "math-master-coach-site.zip"

FILES = ["index.html", "manifest.webmanifest", "sw.js", "css/styles.css", "INSTALL.md", "tests.html"]
FILES += [f"js/{p.name}" for p in sorted((ROOT / "js").glob("*.js"))]
FILES += [f"js/tests/{p.name}" for p in sorted((ROOT / "js" / "tests").glob("*.js"))]
FILES += [f"icons/{p.name}" for p in sorted((ROOT / "icons").glob("*.png"))]

# Every file the service worker pre-caches must exist, and every app module must be pre-cached,
# or the app breaks offline.
sw = (ROOT / "sw.js").read_text()
cached = re.findall(r'"([^"]+\.(?:html|webmanifest|css|js|png))"', sw)
missing = [f for f in cached if not (ROOT / f).exists()]
if missing:
    raise SystemExit(f"sw.js caches files that don't exist: {missing}")
uncached = [f for f in FILES if re.fullmatch(r"js/[^/]+\.js", f) and f not in cached]
if uncached:
    raise SystemExit(f"js files missing from sw.js FILES list (won't work offline): {uncached}")
version = re.search(r'const VERSION = "([^"]+)"', sw).group(1)

if OUT.exists():
    shutil.rmtree(OUT)
for f in FILES:
    dst = OUT / f
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ROOT / f, dst)
ZIP.unlink(missing_ok=True)
with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED) as z:
    for f in FILES:
        z.write(OUT / f, f)
print(f"{version}: {len(FILES)} files -> {ZIP.relative_to(ROOT)}")
