# CV-as-Code

CV (Lebenslauf) als eine einzige Text-Quelle (`data/cv.yaml`), aus der automatisch
PDF (Typst) und DOCX (Pandoc) für Deutsch und Englisch erzeugt werden.

## Dateien

```
cv/
├── data/cv.yaml          # EINZIGE Quelle der Wahrheit (de + en nebeneinander)
├── assets/portrait.png   # Portrait (Headshot) für Kopfzeile
├── templates/cv.typ      # Typst-Template -> PDF
├── templates/reference.docx  # Word-Styles (inkl. KeepTogether) für DOCX
├── scripts/build.py      # Build: yaml -> markdown -> DOCX (pandoc) + PDF (typst)
├── build/                # Zwischen-Markdown (generiert, nicht committet)
├── cv_okiess_de.pdf/.docx  # generierte Artefakte
└── cv_okiess_en.pdf/.docx
```

## Bauen

```bash
python3 cv/scripts/build.py
```

erzeugt `cv/cv_okiess_de.{pdf,docx}` und `cv/cv_okiess_en.{pdf,docx}`.

Voraussetzungen: `typst` und `pandoc` (beide via Homebrew installiert),
Python 3 mit `pyyaml`.

## Ein Projekt ergänzen

In `cv/data/cv.yaml` unter `projects:` einen Block anlegen (Reihenfolge = absteigend):

```yaml
  - id: mein-neues-projekt        # eindeutige ID (Slug)
    start: 2026                  # optional; "end" weglassen = laufend
    end: 2027                    # optional
    title:
      de: "MEIN PROJEKT - FULLSTACK"
      en: "MY PROJECT - FULLSTACK"
    company:
      de: "Kunde GmbH, Köln"
      en: "Customer GmbH, Cologne"
    urls: ["https://example.com"]  # optional
    summary:                      # optional
      de: "Kurzbeschreibung."
      en: "Short description."
    tasks:
      de: "FullStack Software Entwicklung"
      en: "FullStack software development"
    tech:
      de: "NodeJS 24, NestJS 11, TypeScript, Postgres"
      en: "NodeJS 24, NestJS 11, TypeScript, Postgres"
```

Danach `python3 cv/scripts/build.py` ausführen. Fertig.

Wichtige Konventionen:

- Jeder Text, der sich zwischen den Sprachen unterscheidet, bekommt `de:` und
  `en:` zusammen in einem Block — so laufen die Sprachen nie auseinander.
- `tech`, `tasks`, `summary` sind optional; leere Felder werden übersprungen.
- Projekt-Titel ohne Jahreszahl schreiben; die Jahreszahl kommt aus `start`/`end`.

## Akzentfarbe

Überschriften und Links nutzen das dunkle Blau-Grau der Website (`#3b5578`, dort `--brand-deep`).
Bei einer Änderung beide Stellen anpassen: `accent` in `templates/cv.typ` (PDF) und die
Überschriften- und Hyperlink-Stile in `templates/reference.docx` (Word).

## Balance / Pagination

- **PDF (Typst)**: Jeder Projekt-, Karriere- und Ausbildungsblock ist `breakable:
  false` — er wird nie über Seiten getrennt. Abschnittsüberschriften stehen im
  selben unteilbaren Block wie ihr Inhalt.
- **DOCX (Pandoc)**: Projekttitel sind Word-Überschriften (H3) und halten daher
  per „keep with next" an der ersten Zeile. DOCX ist reflow-bar; die endgültige
  Seitenaufteilung bestimmt Word/LibreOffice beim Öffnen.

## Verifikation (optional)

PDF-Seiten als Bilder rendern und Seitenumbrüche prüfen:

```bash
typst compile --root . --input lang=de --format png --ppi 100 \
  cv/templates/cv.typ 'cv/build/de-{p}.png'
```
