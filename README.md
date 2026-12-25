# AstroNotes

A minimal, dark-themed astrophysics and observational instrumentation notebook built with **Astro**, **MDX**, and **KaTeX**.

## Commands

```bash
npm run dev         # Start local dev server (http://localhost:4321)
npm run build       # Build static site into dist/
npm run preview     # Preview the production build locally
npm run anki:export # Export all Anki cards to anki/dist/astronotes-anki.tsv
npm run anki:sync   # Push cards to Anki Desktop via AnkiConnect + sync to AnkiWeb
```

## Project Structure

```text
src/
├── assets/images/        # Optimized images used by <InlineImage />
├── components/
│   ├── Formula.astro     # Reads page formula JSON, renders KaTeX, auto-numbers & lists variables
│   ├── InlineImage.astro # Responsive inline/figure image component with captions
│   └── Summary.astro     # Highlighted summary block for every topic page
├── content/notes/        # Topic pages written in MDX (<slug>.mdx)
├── data/
│   ├── toc.json          # Chapters and page hierarchy (drives TOC & prev/next nav)
│   └── formulas/         # Separate formula JSON file per topic (<slug>.json)
├── layouts/
│   └── BaseLayout.astro  # Dark warm-accent layout, typography, header & footer
├── lib/
│   ├── toc.ts            # Typed TOC helpers and navigation lookup
│   └── formulas.ts       # JSON formula loader and KaTeX renderer
└── pages/
    ├── index.astro       # Table of Contents landing page
    └── notes/[slug].astro
```

## Authoring Workflow

### 1. Add a Chapter or Page

Edit `src/data/toc.json` and add a chapter or page entry:

```json
{
  "slug": "my-topic",
  "title": "My Topic Title",
  "subtitle": "Short description shown in the Table of Contents",
  "formulaFile": "my-topic"
}
```

### 2. Add Formulas for That Page

Create `src/data/formulas/my-topic.json`:

```json
{
  "page": "my-topic",
  "formulas": [
    {
      "id": "example-eq",
      "title": "Optional Equation Title",
      "latex": "E = h\\nu",
      "note": "Optional short remark below the variables.",
      "variables": [
        { "symbol": "E", "meaning": "Photon energy", "unit": "\\text{J}" },
        { "symbol": "h", "meaning": "Planck constant", "unit": "\\text{J}\\,\\text{s}" },
        { "symbol": "\\nu", "meaning": "Optical frequency", "unit": "\\text{Hz}" }
      ]
    }
  ]
}
```

Equations are numbered automatically `(1)`, `(2)`, `(3)`… in the order they appear in the JSON file (override any equation with `"number": "2a"` if needed).

### 3. Write the Topic Page in MDX

Create `src/content/notes/my-topic.mdx`. `<Summary>`, `<Formula>`, and `<InlineImage>` are injected automatically—no manual imports required:

```mdx
---
title: "My Topic Title"
subtitle: "Short description"
updated: "2026-12-09"
---

<Summary keyPoints={["First takeaway", "Second takeaway"]}>
  Concise overview of the topic.
</Summary>

## Section Heading

Write your prose in Markdown and drop in formulas by ID:

<Formula id="example-eq" />

Add images from `src/assets/images/` with `<InlineImage />`:

<InlineImage
  name="my-diagram.jpg"
  alt="Descriptive alt text"
  figure={1}
  caption="Optional figure caption."
  size="default"
  align="center"
/>
```

- `size`: `"compact"` | `"default"` | `"wide"`
- `align`: `"center"` | `"left"` | `"right"` (floats inline alongside text on desktop)
