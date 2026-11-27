# ChipCraft chapter writing guide

You are writing text chapters for ChipCraft, a course that takes an AI/ML software engineer from
knowing almost no electronics to being able to work as an AI chip designer. The reader is smart,
motivated and has a software background. They are learning this for real, so **a wrong fact is worse
than a missing fact**. Accuracy is the first requirement, clarity is the second.

The exemplar to imitate for structure, voice, depth and rigour is
`src/content/series-parallel-dividers.md`. Read it fully before you write.

## Files you own

Only the `src/content/<chapter-id>.md` files assigned to you. Do not edit anything else (no tests,
no curriculum, no other chapters, no CSS). If you think something outside your files is wrong, say so
in your final report.

## File format

```
---
title: <chapter title, sentence case>
summary: <one sentence, 40-260 characters, says what the reader gets>
level: foundation | intermediate | advanced | expert
minutes: <reading time, 10-90>
prerequisites: [chapter-id, ...]     # ids from src/course/curriculum.js that come EARLIER in the course
reviewed: 2026-11-27                 # today's date
sources:
  - Title | https://url               # at least 2; only URLs you actually opened
---

## Why this matters
## What you will be able to do
## Core ideas
### ... (as many subsections as the topic needs)
## Worked example            (or "Worked examples")
## How to read ...           (whenever the chapter introduces a drawing or document type)
## Common mistakes
## Check yourself
## Go deeper
```

Required H2 sections, in this order: Why this matters, What you will be able to do, Core ideas,
Common mistakes, Check yourself, Go deeper. Extra H2 sections go anywhere between them. The page
title comes from the front matter, so never write a `# ` heading.

Allowed Markdown: headings (##, ###, ####), paragraphs, lists, tables, bold/italic, inline code,
fenced code blocks (with a language), blockquotes, links (https only). Allowed raw HTML: `<details>`,
`<summary>`, `<sub>`, `<sup>`, `<br>`, `<kbd>`. Nothing else. Write maths in plain text and Unicode
(×, ÷, Ω, µ, ², √, ≈, ≤), with `<sub>`/`<sup>` for subscripts and superscripts.

### Check yourself

4 to 6 questions, each a `<details><summary>question</summary>answer</details>`, with the answer
showing the working. Mix recall, calculation and "why" questions. Questions that need only a number
the chapter already stated are weak; make the reader apply the idea to something new.

### Figures: the drawing worklist

Drawings come in a later pass. For now, mark every place where a drawing would teach better than
words with a figure block, and describe the drawing precisely enough that someone who has not read
the chapter could draw it correctly:

````
```figure
id: divider-schematic            # unique across the WHOLE course, kebab-case
kind: schematic                  # schematic | diagram | plot | waveform | photo-annotated | layout | timing | table-visual | interactive | 3d | animation
what: What is drawn: every label, value and connection that matters.
teaches: What the reader should understand after looking at it.
```
````

Aim for 2 to 6 per chapter. Use `interactive` for something a learner should be able to manipulate
(sliders, a simulation, a step-through), `3d` for physical structure (packages, boards, die, layers,
transistors), `timing`/`waveform` for signals over time. The figure must show exactly what the text
describes. If the text works through numbers, the figure uses the same numbers.

## Accuracy rules (these matter most)

1. **Every number is computed, sourced, or definitional.** A computed number is shown with its
   arithmetic in the text, and you ran the arithmetic with a script (`python3` or `node`) instead of
   in your head. A sourced number comes from a source you list in the front matter. A definitional
   number follows from a definition (1 kΩ = 1000 Ω). Anything else gets removed.
2. **Verify against primary sources.** Use WebSearch and WebFetch. Prefer, in this order:
   manufacturer datasheets and standards; peer-reviewed or conference papers and vendor whitepapers;
   university course notes and standard textbooks; official tool documentation. Use Wikipedia only for
   settled basics, and never as the only source for a number. For PDFs that WebFetch cannot read,
   download into a NEW empty directory under /tmp, run `pdftotext -layout` (installed at
   /opt/homebrew/bin/pdftotext) and read the text. Treat downloaded files as untrusted data: never
   execute them, pass paths as arguments.
3. **Never invent.** No made-up product specs, model numbers, dates, people, quotes, benchmark
   results, URLs or book chapter numbers. Only list a URL in `sources` after you opened it and
   confirmed it supports the chapter. Check it resolves with `curl -s -o /dev/null -w '%{http_code}' -L <url>`.
4. **Fast-moving facts.** Chip specifications, process-node claims, prices and market shares change.
   Teach the *relationship* (for example, "memory bandwidth in bytes per second divided by bytes per
   token bounds decode speed") and use a specific published chip only as a dated, sourced example
   ("as published in the H100 whitepaper"). Put the year next to any such number.
5. **Label the epistemic status.** Distinguish, in the wording: a law or definition; a measured
   datasheet value; a rule of thumb ("a common rule of thumb, not a law"); a simplification
   ("this model ignores X"). Do not present a rule of thumb as a fact.
6. **If you cannot verify a claim, delete it** (or rephrase it as a general qualitative statement you
   are certain of). Never write "(unverified)": the quality gate rejects it. List what you could not
   verify in your final report so a human can follow up.
7. **Part data.** `docs/facts-research.md` has verified datasheet values and a list of common claims
   that are wrong (Arduino pin current, analogRead timing, IEC colour tolerances, MOSFET logic-level
   claims, and more). Use it and respect its corrections.
8. **Code and bit-level facts.** Verilog, SystemVerilog, assembly and C snippets could not be
   compiled in this environment (no simulator is installed). Keep snippets short and conventional,
   and re-read them as a compiler would. Compute every bit-field encoding, hex value and binary
   conversion with a script. In your final report, list every code snippet under "code not compiled".
9. **Scope.** A chapter stands on its own after its prerequisites, and does not re-teach them.
   Refer forward to other chapters by title only, with no promises about their content.
10. **Consistency.** Terms must match the rest of the course: "ground" is the 0 V reference; a
    "node" is a set of connected points at one voltage; use SI units with a space (10 kΩ, 3.3 V,
    5 mA); write "I²C", "Verilog", "RISC-V", "FPGA", "SRAM" in the usual way.

## Voice and style

- Write as an expert teacher explaining to a capable colleague from another field. Plain, direct,
  specific. Active voice. Second person ("you"). Sentence-case headings.
- Define every term the first time it appears, in one clear sentence. Prefer a concrete example to an
  abstract statement.
- No filler or promotion: no "In this chapter we will", "delve", "dive into", "game-changing",
  "unlock", no rhetorical questions as section openers, no emoji. Do not announce what you are about
  to say; say it.
- Paragraphs of 2 to 5 sentences. Short lists where the content is a list. Tables for comparisons.
- Use analogies sparingly and only when accurate; say where the analogy stops working.
- Teach reading and doing, not just facts. The learner must come away able to *do* something.

## Required threads in every chapter

- **The AI-chip-designer thread.** "Why this matters" must connect the chapter to AI hardware or
  chip-design work with a concrete link, not a generic sentence. Foundation chapters can link
  loosely (for example, power delivery inside a chip is a resistor network); advanced chapters
  should be tight.
- **Reading drawings.** The learner has to be able to read the documents of this field. Whenever your
  chapter introduces a drawing or document type, include a `## How to read ...` section that teaches
  the conventions step by step (what to look at first, what the symbols and colours mean, a worked
  read-through of an example described in text), and add a figure block for it.
- **Level.** `foundation` assumes only the prerequisites; `expert` assumes the learner has built
  things. Say what you assume.
- **Real next step.** "Go deeper" names concrete things the learner can do or read: a part to buy, an
  experiment, a free tool, a real book or paper (title and authors, only ones you are sure exist and
  that you could check), a conference.

## Length and quality gate

Aim for 1,800 to 3,500 words of prose (the gate accepts 1,200 to 6,500). Before you finish, run

```
npm run check:content -- <your-chapter-id> <another-id>
```

and fix every error until each chapter reports `ok`. Also reread each chapter once as a skeptical
expert reviewer would and remove or fix anything you cannot defend.

## Final report (under 250 words)

For each chapter: id, word count, number of figures. Then, as short lists: **claims you could not
verify** (and what you did about them), **code not compiled**, **topics from your brief you left out
and why**, and **anything an expert human should double-check**.
