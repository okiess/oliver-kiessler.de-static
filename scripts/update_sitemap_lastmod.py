#!/usr/bin/env python3
"""Set <lastmod> in sitemap.xml to each URL's last change date.

The date comes from the last git commit that touched the file. Files with
uncommitted changes get today's date, so the script can run right before
committing.

Usage (from the repository root):
    python3 scripts/update_sitemap_lastmod.py
"""
import datetime
import re
import subprocess
import sys
from pathlib import Path
from typing import Callable

BASE_URL = "https://oliver-kiessler.de/"
REPO_ROOT = Path(__file__).resolve().parent.parent
SITEMAP = REPO_ROOT / "sitemap.xml"

URL_BLOCK = re.compile(r"<url>.*?</url>", re.S)
LOC = re.compile(r"<loc>([^<]+)</loc>")
LASTMOD = re.compile(r"<lastmod>[^<]*</lastmod>")


def url_to_path(url: str) -> str:
    """Map a sitemap URL to its file path relative to the repository root."""
    if not url.startswith(BASE_URL):
        raise ValueError(f"URL outside {BASE_URL}: {url}")
    path = url[len(BASE_URL):]
    return path + "index.html" if path == "" or path.endswith("/") else path


def update_lastmod(xml: str, date_for: Callable[[str], str]) -> str:
    """Return the sitemap with every <lastmod> set via date_for(path)."""

    def update_block(match: re.Match) -> str:
        block = match.group(0)
        loc = LOC.search(block)
        if not loc:
            return block
        lastmod = f"<lastmod>{date_for(url_to_path(loc.group(1)))}</lastmod>"
        if LASTMOD.search(block):
            return LASTMOD.sub(lastmod, block)
        indent = re.search(r"\n([ \t]*)<loc>", block)
        prefix = indent.group(1) if indent else "    "
        return block.replace(loc.group(0), f"{loc.group(0)}\n{prefix}{lastmod}", 1)

    return URL_BLOCK.sub(update_block, xml)


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=REPO_ROOT, capture_output=True,
                          text=True, check=True).stdout.strip()


def git_date_for(path: str) -> str:
    """Last change date of a file: today if uncommitted, else its last commit date."""
    if not (REPO_ROOT / path).exists():
        raise FileNotFoundError(f"Sitemap lists a missing file: {path}")
    if git("status", "--porcelain", "--", path):
        return datetime.date.today().isoformat()
    date = git("log", "-1", "--format=%cs", "--", path)
    if not date:
        raise ValueError(f"No git history for {path}")
    return date


def main() -> int:
    old = SITEMAP.read_text(encoding="utf-8")
    new = update_lastmod(old, git_date_for)
    if new == old:
        print("sitemap.xml: lastmod already up to date")
        return 0
    SITEMAP.write_text(new, encoding="utf-8")
    print("sitemap.xml: lastmod updated")
    return 0


if __name__ == "__main__":
    sys.exit(main())
