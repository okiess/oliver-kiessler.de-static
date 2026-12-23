// CV template — renders data/cv.yaml for one language (de/en).
// Usage: typst compile --root <repo> --input lang=de cv/templates/cv.typ out.pdf
// Each project/career/education entry is an unbreakable block (never split).

#let lang = sys.inputs.at("lang", default: "de")
#let data = yaml("../data/cv.yaml")

#let meta = data.at("meta")
#let tr(d) = d.at(lang)

// flowing text: collapse newlines to spaces (reflow full width), rejoin hyphenated words
#let flow(s) = {
  let parts = s.split("\n")
  let out = ""
  for p in parts {
    let t = p.trim()
    if out == "" {
      out = t
    } else if out.ends-with("-") {
      out += t
    } else {
      out += " " + t
    }
  }
  out
}

// preserve hard line breaks (for multi-line tech fields)
#let lines(s) = s.split("\n").join(linebreak())

// render project period from start/end as "(YYYY - YYYY)" / "(YYYY)"
#let period(p) = if "start" in p {
  let s = str(p.at("start"))
  if "end" in p { " (" + s + " - " + str(p.at("end")) + ")" } else { " (" + s + ")" }
} else { "" }

// --- i18n labels ------------------------------------------------------------
#let label = (
  profile: (de: "PROFIL", en: "PROFILE"),
  top-skills: (de: "AKTUELLE TOP SKILLS", en: "CURRENT TOP SKILLS"),
  projects: (de: "PROJEKTREFERENZEN", en: "PROJECTS"),
  projects-sub: (de: "Absteigend in zeitlicher Reihenfolge", en: "In descending chronological order"),
  tasks: (de: "Aufgabenbereich", en: "Scope of work"),
  tech: (de: "Eingesetzte Technologien", en: "Technologies used"),
  career: (de: "LEBENSLAUF / BERUFLICHER WERDEGANG", en: "CV"),
  education: (de: "AUSBILDUNG", en: "EDUCATION"),
  updated: (de: "Letztes Update", en: "Latest update"),
  clients: (de: "Kunden", en: "Clients"),
)
#let L(k) = label.at(k).at(lang)

// --- document setup ---------------------------------------------------------
#set page(
  paper: "a4",
  margin: (x: 2.0cm, y: 1.8cm),
  numbering: (n, total) => if lang == "de" [
    Seite #n von #total
  ] else [
    Page #n of #total
  ],
)
#set text(font: ("Helvetica Neue", "Helvetica", "Arial"), size: 9.5pt)
#set par(justify: false, leading: 0.55em)

#let accent = rgb("#3b5578")  // same as --brand-deep in assets/css/main.css
#let gray = rgb("#555555")
#let card-border = rgb("#e0e0e0")  // very light gray for card borders

// --- helpers -----------------------------------------------------------------
#let heading-block(title) = block(breakable: false)[
  #v(12pt)
  #text(size: 12pt, weight: "bold", fill: accent)[#upper(title)]
  #v(2pt)
  #line(length: 100%, stroke: 1pt + accent)
  #v(10pt)
]

// --- header ------------------------------------------------------------------
#block(breakable: false)[
  #grid(
    columns: (1fr, auto),
    column-gutter: 1cm,
    [
      #text(size: 11pt, fill: accent)[#tr(meta.at("document_title"))]
      #linebreak()
      #text(size: 22pt, weight: "bold", fill: accent)[#tr(meta.at("name"))]
      #linebreak()
      #text(size: 9pt, fill: gray)[#L("updated"): #datetime.today().display("[day].[month].[year]")]
    ],
    align(top + right)[#image("../assets/portrait.png", width: 3.4cm)],
  )
  #v(8pt)
  #align(center)[
    #let c = meta.at("contact")
    #let addr = upper(c.at("street") + ", " + c.at("postal_code") + " " + tr(c.at("city")) + ", " + tr(c.at("country")))
    #text(size: 9pt)[#addr]
    #linebreak()
    #text(size: 9pt)[#upper(tr(c.at("website")) + " - " + c.at("email"))]
    #linebreak()
    #text(size: 9pt)[#upper(c.at("linkedin"))]
  ]
]

// --- profile ------------------------------------------------------------------
#heading-block(L("profile"))
#flow(tr(data.at("profile")))

// --- top skills --------------------------------------------------------------
#heading-block(L("top-skills"))
#flow(tr(data.at("top_skills")))

// --- projects ----------------------------------------------------------------
#heading-block(L("projects"))
#text(size: 9pt, style: "italic", fill: gray)[#L("projects-sub")]
#v(8pt)

#let project-block(p) = block(
  breakable: false,
  width: 100%,
  inset: 6pt,
  stroke: 0.5pt + card-border,
  radius: 3pt,
)[
  #text(size: 10.5pt, weight: "bold", fill: accent)[#tr(p.at("title"))#period(p)]
  #for line in tr(p.at("company")).split("\n") [
    #linebreak()
    #line
  ]
  #if "urls" in p [
    #for u in p.at("urls") [
      #linebreak()
      #text(size: 9pt, fill: accent)[#u]
    ]
  ]
  #if "summary" in p and tr(p.at("summary")).trim() != "" [
    #v(4pt)
    #flow(tr(p.at("summary")))
  ]
  #if "tasks" in p and tr(p.at("tasks")).trim() != "" [
    #v(4pt)
    #text(weight: "bold")[#L("tasks"):]
    #linebreak()
    #flow(tr(p.at("tasks")))
  ]
  #if "tech" in p and tr(p.at("tech")).trim() != "" [
    #v(4pt)
    #text(weight: "bold")[#L("tech"):]
    #linebreak()
    #lines(tr(p.at("tech")))
  ]
]

#for p in data.at("projects") {
  project-block(p)
  v(6pt)
}

// --- career ------------------------------------------------------------------
#heading-block(L("career"))
#for c in data.at("career") [
  #block(breakable: false, width: 100%, inset: 6pt, stroke: 0.5pt + card-border, radius: 3pt)[
    #text(size: 9pt, weight: "bold", fill: accent)[#c.at("start")]
    #linebreak()
    #text(size: 10pt, weight: "bold")[#tr(c.at("title"))]
    #linebreak()
    #text(size: 9.5pt)[#tr(c.at("company"))]
    #v(3pt)
    #if "tasks" in c and tr(c.at("tasks")).trim() != "" [
      #text(weight: "bold")[#L("tasks"):]
      #linebreak()
      #flow(tr(c.at("tasks")))
      #v(3pt)
    ]
    #if "clients" in c [
      #text(weight: "bold")[#L("clients"):]
      #for cl in c.at("clients").at(lang) [
        #linebreak()
        #cl
      ]
      #v(3pt)
    ]
    #if "tech" in c and tr(c.at("tech")).trim() != "" [
      #text(weight: "bold")[#L("tech"):]
      #linebreak()
      #lines(tr(c.at("tech")))
    ]
  ]
  #v(6pt)
]

// --- education ---------------------------------------------------------------
#heading-block(L("education"))
#for e in data.at("education") [
  #block(breakable: false, inset: 6pt)[
    #text(size: 9pt, weight: "bold", fill: accent)[#e.at("date")]
    #linebreak()
    #text(size: 10pt, weight: "bold")[#tr(e.at("title"))]
    #linebreak()
    #text(size: 9.5pt)[#tr(e.at("issuer"))]
  ]
  #v(4pt)
]
