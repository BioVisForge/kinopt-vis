# Changelog

All notable changes to kinopt-vis. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org/).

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

[0.1.0]: https://github.com/BioVisForge/kinopt-vis/releases/tag/v0.1.0
