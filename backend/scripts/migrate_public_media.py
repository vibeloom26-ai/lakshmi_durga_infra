"""One-time migration of frontend/public/images into Cloudinary and media_assets.

Run from backend: .\\.venv\\Scripts\\python.exe scripts\\migrate_public_media.py
It is safe to run again: a file that already has a media record is skipped, so images
replaced in the admin panel are never overwritten. To add images, put them back under
frontend/public/images with the path the site uses, run this, then delete them.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sys

import cloudinary
import cloudinary.uploader
from sqlalchemy import select

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.core.config import get_settings
from app.infrastructure.database import MediaAsset, session_factory


def classify(relative: Path) -> tuple[str, str]:
    parts = relative.parts
    name = relative.stem
    if parts[0] == "exploded": return "services", f"exploded-{parts[1]}-{name}"
    if parts[:2] == ("products", "examples"): return "products", f"product-example-{name}"
    if parts[0] == "services": return "services", f"service-{name}"
    if parts[0] == "products": return "products", f"product-{name}"
    if parts[0] == "company": return "company", f"company-{name}"
    if parts[0] == "clients": return "projects", f"project-{name}"
    if name.startswith("apcpdcl-"): return "comparison", name.replace("apcpdcl-", "apcpdcl-")
    if name == "company-profile-logo": return "hero", "brand-logo"
    if name == "product-category-icons": return "products", "product-category-icons"
    return "products", f"catalogue-{name}"


def main() -> None:
    settings = get_settings()
    if not (settings.cloudinary_cloud_name and settings.cloudinary_api_key and settings.cloudinary_api_secret):
        raise SystemExit("Cloudinary environment variables are not configured.")
    factory = session_factory()
    if factory is None: raise SystemExit("Database is not configured.")
    source = ROOT.parent / "frontend" / "public" / "images"
    if not source.is_dir(): raise SystemExit(f"Image directory is missing: {source}")
    cloudinary.config(cloud_name=settings.cloudinary_cloud_name, api_key=settings.cloudinary_api_key, api_secret=settings.cloudinary_api_secret, secure=True)
    files = [path for path in source.rglob("*") if path.is_file() and path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}]
    with factory() as session:
        known = {(row.metadata_ or {}).get("source_path") for row in session.scalars(select(MediaAsset))}
        order = len(known)
        pending = [path for path in files if f"/images/{path.relative_to(source).as_posix()}" not in known]

        def upload(path: Path) -> tuple[Path, str, str]:
            relative = path.relative_to(source)
            public_id = "lakshmi-durga/" + relative.with_suffix("").as_posix()
            # The WebP sheet shares its name with the PNG one, so it needs its own id.
            if path.suffix.lower() == ".webp" and path.with_suffix(".png").exists():
                public_id += "-webp"
            result = cloudinary.uploader.upload(str(path), public_id=public_id, overwrite=False, resource_type="image", use_filename=False, unique_filename=False)
            return relative, public_id, result["secure_url"]

        with ThreadPoolExecutor(6) as pool:
            for offset, (relative, public_id, url) in enumerate(pool.map(upload, pending)):
                section, slot_key = classify(relative)
                metadata = {"section": section, "slot_key": slot_key, "title": relative.stem.replace("-", " ").title(), "alt_text": relative.stem.replace("-", " "), "display_order": order + offset, "is_active": True, "source_path": f"/images/{relative.as_posix()}"}
                session.add(MediaAsset(provider_public_id=public_id, secure_url=url, media_type="image", metadata_=metadata))
                session.commit()
    print(f"Uploaded {len(pending)} images; {len(files) - len(pending)} were already stored.")


if __name__ == "__main__":
    main()
