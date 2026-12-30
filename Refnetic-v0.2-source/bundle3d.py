"""Rebuild the portable 3D demo with the current model and JavaScript."""
from pathlib import Path

root = Path(__file__).parent
template = root / "lab.html"
if not template.exists():
    template = root / "index.html"
page = template.read_text(encoding="utf-8")
for name in ("weights.js", "engine.js", "renderer.js", "lab.js"):
    source = (root / name).read_text(encoding="utf-8")
    tag = f'<script src="{name}"></script>'
    if page.count(tag) != 1:
        raise ValueError(f"Expected one script tag for {name}")
    page = page.replace(tag, f"<script>\n{source}\n</script>")
(root / "Refnetic-3D.html").write_text(page, encoding="utf-8")