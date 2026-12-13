#!/usr/bin/env python3
"""Build CV PDF (Typst) + DOCX (Pandoc) from data/cv.yaml.

Usage: python3 cv/scripts/build.py
Outputs: cv/cv_okiess_de.{pdf,docx} and cv/cv_okiess_en.{pdf,docx}
"""

import datetime
import os
import subprocess
import sys

import yaml

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(REPO, "cv", "data", "cv.yaml")
TPL = os.path.join(REPO, "cv", "templates", "cv.typ")
BUILD_DIR = os.path.join(REPO, "cv", "build")
OUT = os.path.join(REPO, "cv")

LABELS = {
    "de": {
        "profile": "PROFIL",
        "top_skills": "AKTUELLE TOP SKILLS",
        "projects": "PROJEKTREFERENZEN",
        "projects_sub": "Absteigend in zeitlicher Reihenfolge",
        "tasks": "Aufgabenbereich",
        "tech": "Eingesetzte Technologien",
        "career": "LEBENSLAUF / BERUFLICHER WERDEGANG",
        "education": "AUSBILDUNG",
        "updated": "Letztes Update",
        "clients": "Kunden",
    },
    "en": {
        "profile": "PROFILE",
        "top_skills": "CURRENT TOP SKILLS",
        "projects": "PROJECTS",
        "projects_sub": "In descending chronological order",
        "tasks": "Scope of work",
        "tech": "Technologies used",
        "career": "CV",
        "education": "EDUCATION",
        "updated": "Latest update",
        "clients": "Clients",
    },
}


def tr(value, lang):
    """Pick the language variant from a {de, en} dict, or pass through scalars."""
    if isinstance(value, dict):
        return value.get(lang, "")
    return value


def period(p):
    if "start" not in p:
        return ""
    s = str(p["start"])
    if "end" in p:
        return f" ({s} - {p['end']})"
    return f" ({s})"


def gen_markdown(data, lang):
    L = LABELS[lang]
    m = data["meta"]
    c = m["contact"]
    lines = []

    # portrait (top of first page)
    lines.append(f"![{m['name']}](cv/assets/portrait.png){{ width=3cm }}")
    lines.append("")

    # header
    lines.append(f"# {tr(m['document_title'], lang)}")
    lines.append("")
    lines.append(f"**{m['name']}**")
    lines.append("")
    lines.append(f"{L['updated']}: {datetime.date.today().strftime('%d.%m.%Y')}")
    lines.append("")
    lines.append(
        f"**{c['street']}, {c['postal_code']} {tr(c['city'], lang)}, {tr(c['country'], lang)}**  "
    )
    lines.append(f"{tr(c['website'], lang)} - {c['email']}  ")
    lines.append(f"{c['linkedin']}")
    lines.append("")

    # profile
    lines.append(f"## {L['profile']}")
    lines.append("")
    lines.append(tr(data["profile"], lang))
    lines.append("")

    # top skills
    lines.append(f"## {L['top_skills']}")
    lines.append("")
    lines.append(tr(data["top_skills"], lang))
    lines.append("")

    # projects
    lines.append(f"## {L['projects']}")
    lines.append("")
    lines.append(f"*{L['projects_sub']}*")
    lines.append("")
    for p in data["projects"]:
        lines.append('::: {custom-style="KeepTogether"}')
        lines.append(f"### {tr(p['title'], lang)}{period(p)}")
        lines.append("")
        for cl in tr(p["company"], lang).split("\n"):
            lines.append(f"{cl}  ")
        if "urls" in p:
            for u in p["urls"]:
                lines.append(f"{u}  ")
        lines.append("")
        if "summary" in p and tr(p["summary"], lang).strip():
            lines.append(tr(p["summary"], lang))
            lines.append("")
        if "tasks" in p and tr(p["tasks"], lang).strip():
            lines.append(f"**{L['tasks']}:**  ")
            lines.append(tr(p["tasks"], lang))
            lines.append("")
        if "tech" in p and tr(p["tech"], lang).strip():
            lines.append(f"**{L['tech']}:**  ")
            lines.append(tr(p["tech"], lang))
            lines.append("")
        lines.append(":::")
        lines.append("")

    # career
    lines.append(f"## {L['career']}")
    lines.append("")
    for e in data["career"]:
        lines.append(f"**{e['start']}**  ")
        lines.append(f"**{tr(e['title'], lang)}**  ")
        lines.append(f"{tr(e['company'], lang)}")
        lines.append("")
        if "tasks" in e and tr(e["tasks"], lang).strip():
            lines.append(f"**{L['tasks']}:**  ")
            lines.append(tr(e["tasks"], lang))
            lines.append("")
        if "clients" in e:
            lines.append(f"**{L['clients']}:**  ")
            for cl in e["clients"][lang]:
                lines.append(f"- {cl}")
            lines.append("")
        if "tech" in e and tr(e["tech"], lang).strip():
            lines.append(f"**{L['tech']}:**  ")
            lines.append(tr(e["tech"], lang))
            lines.append("")

    # education
    lines.append(f"## {L['education']}")
    lines.append("")
    for e in data["education"]:
        lines.append(f"**{e['date']}**  ")
        lines.append(f"**{tr(e['title'], lang)}**  ")
        lines.append(f"{tr(e['issuer'], lang)}")
        lines.append("")

    return "\n".join(lines)


def build():
    with open(DATA, encoding="utf-8") as f:
        data = yaml.safe_load(f)

    os.makedirs(BUILD_DIR, exist_ok=True)

    for lang in ("de", "en"):
        md = gen_markdown(data, lang)
        md_path = os.path.join(BUILD_DIR, f"cv_{lang}.md")
        with open(md_path, "w", encoding="utf-8") as f:
            f.write(md)

        docx_out = os.path.join(OUT, f"cv_okiess_{lang}.docx")
        pdf_out = os.path.join(OUT, f"cv_okiess_{lang}.pdf")

        subprocess.run(
            [
                "pandoc",
                md_path,
                "-o",
                docx_out,
                "--reference-doc",
                os.path.join(REPO, "cv", "templates", "reference.docx"),
            ],
            check=True,
        )
        subprocess.run(
            [
                "typst",
                "compile",
                "--root",
                REPO,
                "--input",
                f"lang={lang}",
                TPL,
                pdf_out,
            ],
            check=True,
        )
        print(f"built: {pdf_out}")
        print(f"built: {docx_out}")


if __name__ == "__main__":
    try:
        build()
    except subprocess.CalledProcessError as e:
        sys.exit(e.returncode)
