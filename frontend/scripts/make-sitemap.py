"""Write public/sitemap.xml from the site's own data files.

Usage: python scripts/make-sitemap.py
Re-run after adding products, services or projects.
"""
import re
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = re.search(r'url: "([^"]+)"', (ROOT / "src/lib/platform/site.ts").read_text(encoding="utf-8")).group(1)

def slugs(path, pattern):
    return re.findall(pattern, (ROOT / path).read_text(encoding="utf-8-sig"), re.M)

pages = ["/", "/projects", "/products", "/services", "/quote", "/book-consultation", "/location"]
pages += ["/products/" + s for s in slugs("src/lib/platform/catalogue.ts", r'^\s{2}\[\s*\n\s{4}"([a-z0-9-]+)",', ) or []]
pages += ["/services/" + s for s in slugs("src/lib/platform/service-showcase.ts", r'service\(\s*\n?\s*"([a-z0-9-]+)"')]
projects = re.findall(r'\{ slug: "([a-z0-9-]+)"[^\n]*listed: true', (ROOT / "src/lib/platform/projects.ts").read_text(encoding="utf-8"))
pages += ["/projects/" + s for s in projects]

today = date.today().isoformat()
rows = "\n".join(f"  <url><loc>{SITE}{p}</loc><lastmod>{today}</lastmod></url>" for p in pages)
(ROOT / "public/sitemap.xml").write_text(
    f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{rows}\n</urlset>\n',
    encoding="utf-8",
)
print(len(pages), "pages")
