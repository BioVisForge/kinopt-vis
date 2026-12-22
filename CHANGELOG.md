# Changelog

All notable changes to kinopt-vis. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org/).

## [0.12.0] - 2026-12-22

The version jumps from 0.2.0 to 0.12.0 to match KinOpt 0.12.0, whose run bundles it reads. There are no versions in
between.

### Added

- Run bundles of schema 1.1 (KinOpt 0.12.0), checked against their own contract. Bundles of schema 1.0 still open.
- Gene symbols instead of UniProt accessions in plots, menus and tables. Data files carry the ids as well. Two proteins
  with the same symbol are told apart by their accession; a protein without a symbol keeps its accession.
- Conditional α, of sites that lost a kinase without data, are marked with † on screen and in exports.
- Overview: licences and sources of the network, what was left out of the fit (kinases without data, unused edges,
  inputs without an identifier, series without a baseline), and the prior on α if there is one.
- Exports name the network's licences and warn if they do not allow redistribution.
- A notice on runs fitted with version 1 of the weighted loss (KinOpt 0.11 and older): check this fit (KinOpt's known
  issue KO1).

### Changed

- The loss type and version are shown beside objectives. A comparison gives no objective difference for runs with
  different losses or different priors on α.
- The data file of "Edge load of a site" names the site.
- "Dominant kinase across starts" uses the near-best starts instead of all accepted ones: an accepted start can have a
  clearly worse fit, and its dominant kinase then says nothing about what the data determine.

## [0.2.0] - 2026-12-01

### Added

- TikZ / PGFPlots export laid out per plot for a chosen target (journal single or double column, A4 portrait or
  landscape, 16:9 slide, custom): orientation from the content, 8–11 pt base size with a fixed hierarchy and a 6 pt
  floor, ticks reduced, rotated or abbreviated so labels do not overlap, shared legends, aligned multi-panel figures,
  colour-bar placement, cell labels only when they fit ([#17](https://github.com/BioVisForge/kinopt-vis/issues/17)).
- Export dialog: computed defaults, an override for each, a live preview; settings saved in the `.tex` file.
- A preset per panel in the panel registry; documentation page `docs/tikz-export.md`.
- CI compiles every exported figure with pdflatex and lualatex and checks fonts, page size and data coordinates.

### Changed

- The TikZ export no longer copies the on-screen geometry. Dense series are thinned instead of embedded as 600 dpi
  screen images; only heat maps of more than 3,000 cells use an image, built from the data.
- Fréchet buckets are written in words ("worst 1 %") on screen and in exports; the CSV keeps KinOpt's identifiers.

### Fixed

- "Dominant kinase across starts" names each kinase once, in the legend, instead of in every cell
  ([#16](https://github.com/BioVisForge/kinopt-vis/issues/16)).
- TikZ export of heat maps with categorical cells (data availability, dominant kinase) wrote empty cells.

## [0.1.0] - 2026-11-30

First release: an offline, single-file viewer for KinOpt run bundles (bundle schema 1.0, KinOpt 0.11.0).

### Added

- Bundle loading from a folder, a `.kinopt.zip` or drag and drop, several bundles at once.
- Verification before a bundle opens: manifest against KinOpt's published schema, core tables, every listed file's
  sha256 and size, every table's columns, Parquet dtypes and non-nullable nulls against `tables.json`. A failing bundle
  is refused, with an explicit "Open unverified" that keeps a red banner and marks every export UNVERIFIED. Unlisted
  files and unexplained missing tables are warnings; newer 1.x minors open with a notice; extra tables are shown as data.
- Overview: run identity and provenance (inputs, configuration, seeds, logs), the KinOpt GUI's tiles, model equation,
  workbook Summary sheet, parameter-order check, a warning when the selected start is not accepted.
- 49 panels in eight sections: Inputs & coverage (3), Fit quality (9), Kinase activities (5), α / β weights (6),
  Contributions & knockouts (12), Network (3), Starts & identifiability (5), Diagnostics (6). They cover every figure of
  KinOpt's former app and scripts and of its current fit analysis (docs/design/PLOT_AUDIT.md), plus new diagnostics:
  per-site R², residual diagnostics, α vertex pattern, signed β, spread of weights and dominant kinase across starts, KKT
  per start, negative predictions, data availability.
- The KinOpt model recomputed in the browser (port of `kinopt.analysis` 0.11.0): predictions, activities,
  contributions, knockouts, dominance, fragility, load, knockout matrix, control DAG for any protein. Parity tests
  against the bundles' own tables (three transforms) and 17 scenarios computed by KinOpt itself: largest relative error
  6.2e-16.
- Run comparison A vs B (plus overlays of further runs) with a deltas CSV and an HTML report.
- What-if: α / β edits, edge and kinase knockouts, inhibition, another start's weights, the transform; differences
  shaded, fit and constraint checks, the scenario kept in the URL.
- Exports from every panel: PNG (600 dpi), SVG, vector PDF, CSV and TikZ/PGFPlots, with provenance (bundle id, KinOpt
  version and commit, panel, viewer version) and journal-width fit checks.
- Context bar (site, kinase), inspector, command palette (Ctrl/⌘ + K), light and dark themes, two densities, keyboard
  access; axe (WCAG 2 A/AA) checks on every section in both themes.
- Test fixtures written by KinOpt 0.11.0 on its synthetic example; CI regenerates them and the parity reference with
  `kinopt==0.11.0` and fails on any difference.

Code adapted from phoskintime-vis 0.2.0 is listed file by file in NOTICE.

[0.2.0]: https://github.com/BioVisForge/kinopt-vis/releases/tag/v0.2.0
[0.1.0]: https://github.com/BioVisForge/kinopt-vis/releases/tag/v0.1.0
