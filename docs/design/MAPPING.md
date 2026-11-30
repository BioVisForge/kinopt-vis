# kinopt-vis: mapping memo (Phase 0)

Status: **approved 2026-11-30** with the decisions in §7 and the plotting audit (`PLOT_AUDIT.md`, mapped in §9).
The engineering-parity checklist (§8) is kept current in every PR.

Sources read (read only, nothing changed):

| Source | Ref | Used for |
|---|---|---|
| phoskintime-vis | `main` @ `493e9bd6ed8b51b810459b62414c391141ebf5f4` (0.2.0 + handoff) | code to take over or adapt |
| KinOpt | `main` @ `1ced654e254fc56a65c565271ca8280b4ee8c27b` (read with `git show main:…`; the working tree was not touched) | contract `contracts/kinopt/1.0/`, `docs/Documentation/bundle.md`, `kinopt/analysis/FIGURES.md`, `kinopt/analysis/network.py`, `kinopt/bundle/build.py`, notebook 10 |
| KinOpt | `release/0.11.0-defaults` @ `fee1b11654a23f4bf99cd2090902e7b3387facc7` (the upcoming 0.11.0; no `v0.11.0` tag and no 0.11.0 on PyPI yet) | **the pinned producer** (decision 5): vendored contract, fixtures, parity reference, plotting audit |

A synthetic bundle was produced from a `git archive` of KinOpt `main` in a scratch folder (`write_example(n_starts=4)` and
`api.run`): 38 files, 57 KB zipped, all 28 tables, `resim/`, no `missing` entries. It was used to check the what-if
maths (§4). Nothing from it is committed yet.

---

## 1. Inventory of phoskintime-vis

Classes: **G** = generic, taken over (renamed `pkv`→`kov` where it is a prefix, PhosKinTime wording removed);
**A** = adaptable (taken over, then changed for KinOpt data); **X** = PhosKinTime-only, left out.
Every G and A file is listed in `NOTICE` with source commit `493e9bd` when it is copied.

### 1.1 App shell and UI (`src/`, `src/lib/ui/`)

| Part | Class | Notes |
|---|---|---|
| `main.ts`, `App.svelte` | G | Drop the engine feature flag and the PKT `state_index` context loading; the context options come from KinOpt tables (§3). |
| `app.css` (design tokens, light/dark, density) | G | Same tokens, prefix `--kov-`. Okabe–Ito categorical, viridis sequential, RdBu diverging (decision 0004 of phoskintime-vis). |
| `ui/TopBar`, `Sidebar`, `SectionView`, `Help`, `Opener`, `CommandPalette`, `palette.ts`, `panelState.ts`, `renderQueue.ts`, `RawRows` | G | Wording only ("KinOpt run bundle", `.kinopt.zip`). |
| `ui/Inspector` | G | Shows the panel's KinOpt source (table, columns, `kinopt.analysis` function, former figure) instead of PhosKinTime parity refs. |
| `ui/ContextBar` | A | protein / psite / layer → **target site** (protein + psite) and **kinase** (§3). |
| `ui/state.svelte.ts` | A | New `SECTIONS`, route params `site`, `kinase`; theme/density/sidebar/inspector state unchanged. |
| `ui/Overview` | A | Layout kept; content rebuilt from the KinOpt manifest, `metrics`, check tables (§2). |
| `ui/Compare`, `compare/Section`, `compare/report.ts`, `derive/compare.ts`, `transforms/compare.ts` | A | Same alignment rule (paired by position when `parameter_order_sha256` matches, else by name, unmatched rows listed). Compared quantities change: α, β, estimated series, knockouts, metrics, checks (§3). |
| `ui/WhatIf.svelte` | X (layout reused) | It drives an HTTP simulation engine. KinOpt's what-if runs in the browser from `resim/` (§4); only the control layout is reused. |

### 1.2 Bundle loading, contracts, I/O

| Part | Class | Notes |
|---|---|---|
| `sources/types.ts` (`findRoot`), `sources/zip.ts`, `sources/folder.ts`, `sources/memory.ts` | G | Root = shortest path ending in `manifest.json` (KinOpt uses the same rule). Messages say "KinOpt run bundle". |
| `sources/engine.ts`, `engine/types.ts`, `scripts/mock-engine.mjs`, `contracts/pktengine/` | X | No engine in KinOpt. |
| `model/bundle.ts` (`LoadedBundle`: lazy tables/arrays, sha256 verify, unlisted files, `missingReason`) | A | `missing`/`skipped` entries are `{item, reason}` in KinOpt (`{artifact, reason}` in PKT). Adds `resim()` access and the table-contract check (§5). |
| `model/types.ts` (`BundleMeta`) | A | KinOpt fields: `kinopt_version`, `git_dirty`, `doi`, `bundle_writer_version`, `run_created_utc`, `seeds`, `selected_start`, `inputs[].copied/path`, `config`. No layers, parameter groups or known issues. |
| `contracts/index.ts`, `version.ts`, `adapters/{index,types}.ts` | G | Same flow: parse version → adapter by major → precompiled ajv validator → adapt. |
| `contracts/adapters/v1.ts` | A | New KinOpt 1.x adapter; contract `1.0`, **not draft** (KinOpt marks it `STABLE`). |
| `contracts/phoskintime/` | X | Replaced by a vendored copy of `contracts/kinopt/1.0/` (byte-identical, with its source in `contracts/kinopt/1.0/SOURCE.md`). Source: the `v0.11.0` tag once it exists; until then `release/0.11.0-defaults` @ `fee1b11`, marked **provisional** in `SOURCE.md` and in the app's About/Inspector (decision 5). It has 29 tables (`prediction_check` added) and the `multistart` columns `kkt_stationarity`, `kkt_passed`. |
| `scripts/build-validators.mjs` | G | Root path `contracts/kinopt`. |
| `scripts/sync-contracts.ts` | A | Copies from a KinOpt checkout at a given commit and writes `SOURCE.md`. |
| `io/parquet.ts` (hyparquet, null → NaN + validity mask), `io/npy.ts`, `io/sha256.ts`, `workers/client.ts`, `workers/decode.worker.ts` | G | Unchanged. |
| `perf/spans.ts` | G | Kept (cheap, used by tests). |

### 1.3 Panels and plots

| Part | Class | Notes |
|---|---|---|
| `panels/PanelCard`, `Loading`, `availability.ts`, `types.ts`, `registry.ts` (structure) | G/A | Registry fields kept except `workflow` (KinOpt has one, `local`) and `parity` → `source: {table(s), fn: 'kinopt.analysis.…', figure: '<former figure>' or null}`; `topic` = KinOpt section ids. |
| `plot/*` (SveltePlot wrappers, `fast/` canvas dots, `zoom/` pan/zoom, `arrows.ts`, `PixelArrows`) | G | Unchanged. |
| `export/*` (PNG/SVG/PDF, compose, dialog, fonts, settings), `tikz/*` | G | Unchanged apart from names. PKV Sans font kept with its OFL notice in `THIRD_PARTY.md`. |
| `transforms/stats.ts`, `kde.ts`, `box.ts`, `table.ts` | G | Unchanged. |
| `transforms/gof.ts` | A | Keep all; `protwiseGofOffsets` (±1.96 / ±2.576 × std(observed)) is exactly KinOpt's `goodnessoffit` rule (audit C7), renamed `stdBandOffsets`. |
| `transforms/envelope.ts` | A | Keep quantile envelopes; drop the PKT step-evaluation. |
| `transforms/kl.ts` | X | PhosKinTime's KL figure has no KinOpt counterpart. |
| `panels/shared/Heatmap` | A | → α matrix, knockout matrix, activity heatmap, dominance grid, site × time heatmaps. Nulls drawn empty, never as 0. |
| `panels/shared/Gof` | A | → observed vs estimated scatter. |
| `panels/shared/FastLines`, `Selection` | G | Many contribution / activity lines; brushing. |
| `panels/networkmodel/TimeSeries`, `protwise/ModelFit` | A | → observed vs estimated per site. |
| `panels/networkmodel/Kinase` | A | → kinase activity a_k(t) (lines, not steps). |
| `panels/networkmodel/Residuals` | A | → residuals per site and time. |
| `panels/networkmodel/Multistart` | A | → multistart objectives with success / accepted / selected. |
| `panels/networkmodel/ParamParallel` | A | → α and β of every start (parallel coordinates, selected start highlighted). |
| `panels/networkmodel/PosteriorCi` (interval pattern) | A | → β with its [lower, upper] bounds. |
| `panels/networkmodel/Insights` (degree histogram part) | A | → node degree of the α network. |
| `panels/protwise/Knockouts` (baseline vs knockout with `DifferenceY` shading) | A | → what-if baseline vs modified curve. |
| `panels/common.ts` (`histogram`, `symlogTicks`, `fmt`) | A | PKT label helpers removed. |
| `panels/protwise/*` (others), `panels/networkmodel/*` (others: posterior, Pareto, profile, steady, sensitivity, matrices, param dist/corr, convergence trace, all trajectories), `panels/shared/Sensitivity`, `Ridgeline`, `derive/trajectories.ts`, `derive/raw.ts` | X | ODE-, posterior- and model-specific. (`derive/raw.ts` may come back if a large bundle needs canvas raw lines.) |

### 1.4 Tests, build, tooling

| Part | Class | Notes |
|---|---|---|
| `vite.config.ts` (two builds: pages + `--mode single` via vite-plugin-singlefile), `svelte.config.js`, `tsconfig.json`, `eslint.config.js`, `playwright.config.ts`, `.nvmrc` | G | Same scripts: `build`, `build:single`, `test`, `test:e2e`, `lint`, `check`. |
| `tests/unit/{bundle,contracts,npy,sha256,kde,quantiles,transforms,registry,export,tikz,fastdots,arrows,compare}.test.ts`, `tests/unit/helpers.ts` | G/A | Re-pointed at the KinOpt fixtures. |
| `tests/e2e/{helpers,viewer,ui,export,compare,pan-zoom,fast-layers}.spec.ts` | A | Same structure (file:// single build, Chromium + Firefox, axe on every section). |
| `tests/parity/parity.test.ts`, `tests/reference/compute_reference.py`, `vitest.parity.config.ts` | A | Reference computed by **KinOpt's own functions** (§4.3) instead of a re-implementation. |
| `tests/fixtures/make_fixtures.py` (PKT spec fixtures) | X | Replaced by fixtures written by KinOpt itself (§5.1). |
| `tests/visual/` snapshots, `bench/`, `docs/profile/`, `scripts/{perf,profile,frames,perf-table}.mjs` | X (for now) | Bundles are small (the local reference bundle's largest table has 10,816 rows); revisit only if a real run is slow. |
| `scripts/copy-demo.mjs` | A | Copies the synthetic bundle into the Pages build. |
| Docs site (Zensical), `scripts/screenshots.mjs`, `gallery.mjs`, release tooling (`release.mjs`, bump-my-version, git-cliff), `release.yml`, `tikz-compile.yml`, `upstream-contract.yml` | X (for v0.1.0 work) | No releases or tags in this task. README + a short user guide in `docs/` instead; the Pages site is the demo itself. |
| CI `ci.yml` jobs: lint+types, unit+parity, build, e2e | A | Python is not needed in CI if fixtures and references are committed (§5.1). |

---

## 2. Every KinOpt table → view and panel

Section ids: `overview`, `fit`, `activity`, `weights`, `control` (contributions & knockouts), `network`, `diag`,
`compare`, `whatif` (§3). R = reuse, A = adapt, N = new. Every table also has the generic "View data" raw-rows view
and CSV export through `PanelCard`.

| # | Table (core) | Panel(s) | Section | Kind | What it shows |
|---|---|---|---|---|---|
| 1 | `edge_weights` (core) | `w-alpha-matrix`, `w-alpha-site` | weights | A Heatmap; N stacked bar | Kinase × site α grid (empty where no edge); per-site α shares (Σ = 1). Also input of what-if and network. |
| 2 | `regulator_weights` (core) | `w-beta` | weights | A PosteriorCi pattern | β per kinase component with its [lower, upper] bound; at-bound components marked; protein row labelled "protein" (component null). |
| 3 | `observed` (core) | `fit-site`, `fit-gof`, `fit-residuals`, `fit-heatmap` | fit | A TimeSeries, Gof, Residuals, Heatmap | Observed vs estimated per site; scatter of all points; residual vs time; site × time grid (observed, estimated, residual). |
| 4 | `estimated` (core) | (same as 3) | fit | | |
| 5 | `multistart` (core) | `diag-multistart`, `diag-kkt-starts` | diag | A Multistart; N | Objective by start (ranked), success, residual, KKT stationarity and verdict, accepted, selected. |
| 6 | `metrics` (core) | Overview headline; `fit-metrics` | overview, fit | N table | The workbook Summary (numeric value or text). |
| 7 | `multistart_parameters` | `diag-start-params` | diag | A ParamParallel | Every start's α and β, selected start highlighted; spread across accepted starts. Also the "load start i" source of what-if. |
| 8 | `convergence` | `diag-convergence` | diag | A (Multistart dot/strip) | Per start: Δ objective from best, constraint violation, runtime, ‖θ‖₂. (KinOpt has no per-iteration history, so PKT's iteration-trace panel does not apply.) |
| 9 | `constraint_checks` | `diag-constraints` | diag | N | Residual vs tolerance (log x) per check (`alpha_sum`, `beta_sum`, `alpha_bound`, `beta_bound`), pass/fail. |
| 10 | `kkt_conditions` | `diag-kkt` | diag | N (same chart as 9) | Stationarity, primal/dual feasibility, complementary slackness vs tolerance; multiplier source. |
| 11 | `kkt_multipliers` | `diag-kkt-mult` | diag | N bar | Multiplier per label, grouped by kind (equality / lower / upper). |
| 12 | `reconstruction` | `diag-reconstruction`; Overview badge | diag | N | max \|error\| vs tolerance per site; next to it the viewer's own recomputation error (§4). |
| 13 | `kinase_activity` | `act-lines`, `act-heatmap` | activity | A Kinase, Heatmap | a_k(t) per kinase (selected kinase highlighted); kinase × time grid. |
| 14 | `kinase_activity_summary` | `act-summary` | activity | N table + bar | Former CSV; bar of `latent_auc_abs`, columns β sites / at bound / top site. |
| 15 | `kinase_site_detail` | `act-site-detail` | activity | N | Former "β-site rows" drilldown: importance share per component of the selected kinase, β, at bound, has series. |
| 16 | `contributions` | `ctl-decomposition` | control | N (FastLines + Line) | Former "Target reconstruction and contributions": observed, reconstructed, contributions of kinases with `rank_in_target ≤ 8` for the selected site. |
| 17 | `knockouts` | `ko-dist`, `ko-top`, `ko-site` | control | A histogram; N bars; table | ΔAUC histogram (45 bins, density, rule at 0); 20 largest / smallest `delta_auc_abs` ("activating" positive, KinOpt's sign note quoted in the panel); knockouts of the selected site sorted by ΔAUC. |
| 18 | `knockout_matrix` | `ko-matrix` | control | A Heatmap | Rows by `kinase_order`, columns by `target_order`, value `effect`, diverging around 0, null = empty cell; "selected cells" CSV = former heatmap-edges download. |
| 19 | `target_dominance` | `ctl-dominance` | control | A Heatmap | Site × window (overall/early/mid/late) share, dominant kinase as cell label. |
| 20 | `target_fragility` | `ctl-fragility-dist`, `ctl-fragile-top` | control | A histogram; N bar | Histogram of `fragility` (35 bins, density); top 25 sites, x in [0, 1.05]. |
| 21 | `observed_vs_reconstructed` | `fit-obs-vs-rec` | fit | A Gof | x `obs_auc_abs`, y `pred_auc_abs`, y = x and y = x ± `band_offset`, labels where `labelled`. |
| 22 | `edge_load` | inside `ctl-decomposition` (top-k filter); `ctl-edge-load` | control | N bar | Per edge \|AUC\| of the contribution and rank in its site (selected site). |
| 23 | `kinase_load` | `ctl-load`, `ctl-breadth-load`, `ctl-pressure-load` | control | N bar; A scatter | Top-25 control load; breadth vs load (labels above 1.0); constraint pressure vs load. |
| 24 | `bound_pressure` | `w-bound-pressure` | weights | N stacked bar | β components at lower / upper bound per kinase. |
| 25 | `network_edges` | `net-alpha` | network | **N** graph | Bipartite kinase → site graph: width `1 + 6·weight/max`, colour by `sign` (+, −, 0/null), filter all / activating / suppressing (former three gravis graphs). |
| 26 | `network_nodes` | `net-alpha`, `net-degree` | network | N; A Insights histogram | Node size `12 + 2·log1p(degree)`, dominant kinases filled; degree histogram. |
| 27 | `control_dag` | `net-control-dag` | network | **N** layered graph | Protein → site → kinase, width by weight, solid (+) / dashed (−). The bundle holds KinOpt's default root (EGFR; empty on the synthetic data). The panel offers any protein as root and recomputes the DAG from `knockouts` with KinOpt's rules (parity-tested, §4.3); the bundled table is used as is when the root matches. |
| 28 | `curve_similarity` | `fit-frechet` | fit | N bar + table | Fréchet distance per site, coloured by `frechet_bucket`, `has_nan` flagged. |

Non-table files:

| File | View |
|---|---|
| `resim/kinase_series.parquet`, `resim/model.json` | What-if (§4); the model equation and transform are quoted in the Inspector. |
| `arrays/multistart_params.npy` | **No own view**: it is the wide form of `multistart_parameters`. The loader checks its shape (starts × (#α + #β)) and that it equals `multistart_parameters` in the documented order; a mismatch is a bundle warning. |
| `provenance/run_config.json`, `config_resolved.json`, `logs/*.log`, `inputs/*.csv` | Overview → Provenance card: config as a key/value table, log viewer (text), inputs with sha256 and "copied / referenced only". |
| `provenance/kinopt_results.xlsx` | Download only. Reading xlsx would need a new dependency; every sheet is already a table. |

| 29 | `prediction_check` (0.11.0 contract) | `diag-negative` | diag | N | Per site: smallest summed prediction (before the transform) and the number of negative time points; flagged sites listed first, linked to `fit-site`. |

**Tables with no view: none of the 29.** `edge_load` and `network_nodes` have small panels of their own but mostly
feed others (decomposition top-k, node size). Tables a newer 1.x bundle adds beyond the vendored contract are listed
under Diagnostics → "Other tables" with the generic data view and the manifest's column info.

### 2.1 Former app figures and outputs → panels

Every row of KinOpt's "Former app figures and script outputs → bundle tables" (bundle.md), plus the extra items of
`kinopt/analysis/FIGURES.md`.

| Former figure or output | Panel |
|---|---|
| Kinase control load (bar, top 25) | `ctl-load` |
| Kinase breadth vs control load | `ctl-breadth-load` |
| Constraint pressure vs control load | `ctl-pressure-load` |
| Target control dominance distribution | `ctl-fragility-dist` |
| Most fragile targets | `ctl-fragile-top` |
| Observed vs reconstructed target magnitude | `fit-obs-vs-rec` |
| Distribution of knockout effects (ΔAUC) | `ko-dist` |
| Strongest activating / suppressing edges | `ko-top` (two facets) |
| Kinase × target knockout heatmap | `ko-matrix` |
| Latent kinase activity A(t) | `act-lines` |
| Target reconstruction and contributions | `ctl-decomposition` |
| β-site detail of a kinase | `act-site-detail` |
| Alpha network; activating / suppressing edges | `net-alpha` (filter) |
| EGFR control logic DAG | `net-control-dag` |
| Latent kinase activity summary (CSV) | `act-summary` |
| Target dominant kinases (CSV) | `ctl-dominance` + `ctl-fragile-top` data view |
| Kinase load (CSV) | `ctl-load` data view |
| Knockout effects (CSV) | `ko-site` / `ko-top` data view (whole table) |
| Curve similarity (`frechet_kinopt.csv`) | `fit-frechet` |
| What-if (changed α or β) | What-if section |
| Knockout effects for selected target (side table) | `ko-site` |
| Download heatmap edges | `ko-matrix` → "selected cells" CSV |
| Overview metrics (edges, kinases, targets, knockout rows) | Overview |
| Dominance windows (early / late) | `ctl-dominance` caption (indices from the 4 / 4 rule) |

---

## 3. Navigation

> Superseded by §9 (final list after the plotting audit). Kept for the record.

Order (sidebar, command palette, URL hash `#/<section>/<panel>?site=<protein>:<psite>&kinase=<k>`):

1. **Overview**: run identity (bundle id, KinOpt version, commit, dirty, DOI, created), sha256 verification, model
   and transform, seeds and selected start, headline metrics, check badges (constraints, KKT, reconstruction,
   multistart accepted), counts (edges, kinases, sites, knockout rows), missing / skipped / warnings, provenance.
2. **Fit quality**: `fit-site`, `fit-gof`, `fit-residuals`, `fit-heatmap`, `fit-obs-vs-rec`, `fit-frechet`, `fit-metrics`.
3. **Kinase activities**: `act-lines`, `act-heatmap`, `act-summary`, `act-site-detail`.
4. **α / β weights**: `w-alpha-matrix`, `w-alpha-site`, `w-beta`, `w-bound-pressure`.
5. **Contributions & knockouts**: `ctl-decomposition`, `ctl-edge-load`, `ctl-dominance`, `ctl-fragility-dist`,
   `ctl-fragile-top`, `ctl-load`, `ctl-breadth-load`, `ctl-pressure-load`, `ko-dist`, `ko-top`, `ko-matrix`, `ko-site`.
6. **Network**: `net-alpha`, `net-control-dag`, `net-degree`.
7. **Diagnostics**: `diag-constraints`, `diag-kkt`, `diag-kkt-mult`, `diag-reconstruction`, `diag-multistart`,
   `diag-convergence`, `diag-start-params`, Other tables.
8. **Compare**: run A vs run B (and more runs as overlays): α / β deltas (aligned by `parameter_order_sha256` or by
   name), estimated series, knockout ΔAUC, metrics, check verdicts, config diff; HTML report and CSV.
9. **What-if** (§4).

Global context bar: **site** (protein + psite, from `edge_weights`) and **kinase** (from `regulator_weights`). Panels
with a selection (`fit-site`, `ctl-decomposition`, `ko-site`, `act-site-detail`, `act-lines`, `net-*` highlight) follow
it; clicking a cell, bar or node sets it.

Network graphs are drawn with the existing SveltePlot marks (`Dot`, `Line`/`Arrow`, `Text`) and a small deterministic
layout written here (bipartite columns sorted by degree and barycentre; layered DAG). No graph library is needed.

---

## 4. What-if (in the browser, from `resim/`)

Model (`resim/model.json`, `kinopt.analysis.network`):
`a_k(t) = Σ_j β_kj X_kj(t)`, `c_ik(t) = α_ik a_k(t)`, `prediction_i(t) = transform(Σ_k c_ik(t))`, transform ∈ {clip,
none, softplus} (the run's is in `model.json`). AUC = trapezoid over normalised time `t / (max t + 1e-12)`; magnitudes
are AUC(|y|) and max |y|.

### 4.1 Inputs and what they allow

| Inputs | Recalculation offered |
|---|---|
| `edge_weights` + `regulator_weights` + `resim/kinase_series` + `model.json` | Baseline a_k(t), c_ik(t), predictions (equal to `estimated`). |
| + edited α of one site | New prediction of that site. Options: renormalise the other α to Σ = 1, or leave Σ ≠ 1 and flag the constraint. α outside [0, 1] flagged. |
| + edited β of one kinase | New a_k(t) and every site it reaches; Σβ = 1 option; [lower, upper] from `regulator_weights` flagged. |
| knock out one edge (site, kinase) | KinOpt's knockout: α_ik = 0, remaining α renormalised if their sum > 1e-12. |
| knock out a kinase | The same for every site of the kinase at once (not a KinOpt table; tested against KinOpt functions, §4.3). |
| inhibit a kinase ×f (0 ≤ f ≤ 1) | a_k(t) scaled, no renormalisation. |
| load start *i* (`multistart_parameters`) | Predictions of any start, not only the selected one. |
| transform switch | clip / none / softplus on the same weights. |
| + `observed` | Fit of the modified model per site and overall (residuals, SSE, RMSE). |

Outputs: modified vs baseline curves with the difference shaded (adapted `Knockouts` pattern), ΔAUC / Δpeak per site,
dominant kinase and share per window, the changed rows as CSV, and the full scenario (edits) in the URL hash so a
scenario can be shared.

Not offered: refitting (no optimiser in the browser), the weighted objective (its weights are not in the bundle), or
changing input series. `metrics`: SSE and the pooled R² reproduce the workbook's values from `observed` and the recomputed prediction (unit test), so the what-if shows SSE, RMSE and R²; MSE, MAE and MAPE are not shown.

### 4.2 Must match KinOpt exactly

Implemented as pure TypeScript (`src/lib/resim/`), float64, NaN rules as KinOpt's (a kinase with no series or no β has
null activity; sums over kinases skip missing contributions; all missing → null). With unchanged weights, recomputing
from the bundle must reproduce KinOpt's own tables:

| Table | Columns compared |
|---|---|
| `estimated` | `value` (run's transform) |
| `kinase_activity` | `activity` |
| `contributions` | `contribution` |
| `knockouts` | the 8 AUC / peak columns and `ko_rank_site` (`renormalize_alpha` true, transform none, as KinOpt computes them) |
| `edge_load`, `kinase_load` (`total_load_auc_abs`), `target_fragility` (pred AUC / peak, fragility, dominant kinase), `target_dominance` | all numeric columns, dominant kinase names |
| `control_dag` | recomputed for every protein with knockouts, against `kinopt.analysis.control_dag(ko, protein=P)` |

Tolerance: |Δ| ≤ 1e-12 · max(1, |x|); ranks and names equal; nulls in the same places. Checked in this Phase 0 on the
synthetic bundle with a numpy port of the same formulas: `estimated` max error 4.4e-16, `kinase_activity` and
`knockouts.delta_auc_abs` exact; `arrays/multistart_params.npy` (4 × 13) equals `multistart_parameters` exactly. (The first try compared null components with `is None` and got errors; null
handling is the main risk, so it is tested on its own, §5.)

### 4.3 Parity tests against KinOpt's output

- **Baseline parity** (unit tests, no Python): the committed synthetic bundle is KinOpt's own output; the TS
  recomputation is compared with the tables above.
- **Scenario parity**: `tests/reference/compute_reference.py` runs against KinOpt at the pinned commit and calls
  `kinopt.analysis` itself (`kinase_activity`, `contributions`, `reconstruction`, `knockouts`, `target_dominance`,
  `target_fragility`, `control_dag`) on modified α / β tables for a fixed list of scenarios (edit one α with and without
  renormalisation, edit β, knock out each kinase, load each start, each transform). It writes
  `tests/reference/out/scenarios.json` (committed); `tests/parity/whatif.test.ts` compares. Regenerating the reference
  is a script, not a CI step.

---

## 5. Testing

### 5.1 Fixtures (decision 1)

- `tests/fixtures/make_fixtures.py` (run with a Python that has KinOpt installed): `write_example` + `api.run` in the
  neutral, real folder `/tmp/kinopt-example` (KinOpt resolves symlinks, so it must not be a link; no user path enters
  the manifest's `config`; the folder is deleted when the script ends), twice: `synthetic` (the
  example as shipped: 4 starts, `prediction_transform = "none"`) and `synthetic-clip` (the same inputs with
  `prediction_transform = "clip"`, for the comparison tests). It copies each zip to `tests/fixtures/` and writes the
  mutated copies of §5.2 with pyarrow. All values are KinOpt's synthetic example (seeded random numbers); no real data.
- `tests/reference/compute_reference.py` writes the scenario reference `tests/reference/scenarios.json` (§4.3).
- Committed: both bundles, the mutated variants, the reference, and `tests/fixtures/SOURCE.md` (KinOpt version and
  commit, command).
- **CI job "Fixtures match pinned KinOpt"**: installs KinOpt (`kinopt==0.11.0` from PyPI once it is released; until
  then `git+https://github.com/bibymaths/KinOpt@fee1b11…`), regenerates everything into a temporary folder and runs
  `tests/fixtures/compare_fixtures.py`, which fails on any difference. A bundle cannot be byte-identical between two
  runs, so the comparison is on content: the file list; every table and array decoded, cell by cell (strings,
  booleans, integers and nulls exactly; floats to 1e-6 relative + 1e-10 absolute, because KinOpt's optimiser differs at about 3e-9 relative between CPUs (seen on GitHub's runners)); the
  manifest without the fields that record *when* and *where* (`created_utc`, `run_created_utc`, `bundle_id`,
  `producer.git_*`, file `sha256`/`bytes`); the provenance files are compared by name only
  (workbook, logs: timestamps), `run_config.json` without its timestamps; the convergence column `runtime_s` is
  excluded. The list of excluded fields lives in the script and is printed by the job.
- The real reference bundle (`KinOpt/results_v0.11.0_reference/`) is used only by an opt-in local check
  (`KINOPT_REAL_BUNDLE=… npm run test:local`), never copied into the repo; `.gitignore` gets `*.kinopt.zip` outside
  `tests/fixtures/`.

### 5.2 Unit tests (vitest)

Loader and validation:

| Case | Expected |
|---|---|
| valid synthetic bundle, as folder and as zip, and nested inside an extra top folder | opens; 28 tables; sha256 verified; no notices |
| tampered file (one byte of a Parquet table changed, manifest unchanged) | refused (sha256 mismatch, file named); "Open unverified" opens it with a red banner and every export marked unverified |
| file listed in the manifest but absent | refused, file named; "Open unverified" as above |
| unlisted file added | opens with a warning naming the file |
| `bundle_schema: "2.0"` | refused, unsupported major, message names the supported majors |
| `bundle_schema: 1.0` (a number) | refused, invalid manifest (schema says string) |
| `bundle_schema: "1.1"` with an extra table and an extra column | opens with a "newer minor" notice; unknown table under Other tables; unknown column ignored |
| core table missing | refused (contract rule) |
| non-core table missing and listed in `manifest.missing` | opens; its panels unavailable with the manifest's reason |
| non-core table missing and not listed | flagged invalid; panels unavailable with "not listed in manifest.missing" |
| column with wrong dtype / non-nullable column with a null | table-contract check fails, named |
| **null ≠ 0**: `regulator_weights.component` null, `knockouts.delta_auc` null, `observed.value` null, nullable bool null | read as null (NaN with validity 0, or null), never 0 / "" / false; plotted as gaps, shown as empty cells, exported as empty CSV fields |
| `multistart_params.npy` shape and equality with `multistart_parameters` | equal on the fixture; mutated copy gives a warning |

Also: contract adapter, npy, sha256, transforms (histogram, quantiles, KDE), resim parity (§4.3), control-DAG
recomputation, network layout (deterministic positions), compare alignment, registry (every panel's required tables
exist in the contract; every table is used by at least one panel or listed as no-view), export (PNG/SVG/PDF, TikZ
snapshots).

### 5.3 Component tests (decision 2)

phoskintime-vis uses vitest in the `node` environment only (no jsdom, no testing-library), so none are added. Panels are
tested in Playwright against the built app, as in phoskintime-vis: each panel renders, its "View data" rows equal the
source table, nulls appear as empty cells, and a selection in the context bar updates it.

### 5.4 End to end (Playwright, Chromium + Firefox, `file://` single build)

- Load the synthetic bundle (zip, and folder through the directory input); open **every section** and every panel;
  no console errors; axe (wcag2a/aa) on every section in light and dark.
- Context: pick a site and a kinase; dependent panels update; the URL hash round-trips.
- What-if: knock out a kinase, check the shown ΔAUC against `knockouts`; reset.
- Compare: open the synthetic bundle twice (and a second fixture run with another seed) and open Compare.
- Exports: PNG, SVG, PDF of one panel per section.
- Offline: the page makes no network request (Playwright request log must be empty except `file://`).
- Pages build: the demo loads the bundled synthetic example from its own origin.

### 5.5 CI and build

- Jobs (exact names, to add as required checks, decision 4): `Lint and type check`, `Unit and parity tests`,
  `Build (single file + pages)`, `End-to-end (Chromium + Firefox, file://)`, `Fixtures match pinned KinOpt`. The
  single-file size is printed by the build job; budget 2.5 MB as in phoskintime-vis.
- Dependabot: add the `npm` ecosystem in the first PR that adds `package.json`.
- GitHub Pages and releases: `publish.yml` (on a `v*` tag) tests, builds the single file, creates the GitHub release
  (`kinopt-vis-<version>.html`, `SHA256SUMS`, release notes) and deploys the Pages demo; Zenodo archives the release.
  The `github-pages` environment accepts `main` and `v*` tags.

---

## 6. Phase 1 plan (PRs)

1. **Shell + loader**: package.json (same pinned versions as phoskintime-vis), build, shell, sources, contract
   (vendored KinOpt 1.0), loader with table-contract check, Overview, fixtures, loader unit tests, e2e skeleton,
   dependabot npm, NOTICE.
2. **Fit quality + Diagnostics**.
3. **Kinase activities + α/β weights**.
4. **Contributions & knockouts**.
5. **Network** (graph layout, control DAG recomputation + parity).
6. **What-if** (resim engine + scenario parity reference).
7. **Compare + exports** wiring, e2e over every section.
8. **Pages demo** deploy.

Each PR: tests for what it adds, CI green, merged with a merge commit.

## 7. Decisions (approved 2026-11-30)

1. **Fixtures**: the KinOpt-generated synthetic bundles and the parity reference are committed (synthetic data only),
   and the CI job `Fixtures match pinned KinOpt` regenerates them from the pinned KinOpt and fails on any difference
   (§5.1).
2. **Component tests**: the phoskintime-vis tooling, Playwright against the built app; no jsdom or testing-library
   (§5.3).
3. **Invalid bundles**: phoskintime-vis defines no policy (it opens every bundle and shows a sha256 badge), so:
   a sha256 mismatch or a listed file that is absent → **refused** by default, with an explicit **Open unverified**
   action; an unverified bundle keeps a red banner visible on every screen, and every export (image footer, PDF
   metadata, CSV header comment, TikZ comment, compare report) is marked `UNVERIFIED`. Unlisted extra files → a warning
   only. Manifest-schema failures, an unsupported major version and a missing core table stay hard refusals.
   Verification therefore runs before the bundle opens.
   Addition (approved 2026-11-30): a table whose Parquet type differs from the contract dtype, or with a null in a
   non-nullable column, is treated like a checksum mismatch (refused, with "Open unverified"). Types come from the
   Parquet schema and nulls from the column chunks' null counts, so no table is decoded to check it.
4. **Required checks**: the job names are listed in §5.5; the owner adds them to the ruleset.
5. **Contract** (done 2026-11-30: vendored from `v0.11.0` = `899b737`, not provisional; fixtures job on
   `kinopt==0.11.0`): `contracts/kinopt/1.0` from the `v0.11.0` tag; until the tag exists, from `release/0.11.0-defaults`
   @ `fee1b11`, marked provisional; when the tag appears: re-vendor from it (`scripts/sync-contract.mjs`), remove the
   provisional mark (`adapters/v1.ts`, `SOURCE.md`), and pin the fixtures job to `kinopt==0.11.0` from PyPI
   (`tests/requirements-fixtures.txt`).
6. **Branding**: text only for now; a logo later in the BioVisForge style used by KinOpt.
7. **Control DAG**: any protein selectable as the root, recomputed in the browser.
8. **KinOpt limits from the audit** filed upstream (label enhancement): per-start dual feasibility and complementary
   slackness ([bibymaths/KinOpt#17](https://github.com/bibymaths/KinOpt/issues/17), contract 1.1, affects `ms-kkt`);
   `kinopt bundle` for 0.10.x results ([bibymaths/KinOpt#18](https://github.com/bibymaths/KinOpt/issues/18), low
   priority, affects Compare). kinopt-vis does not change KinOpt.

## 8. Engineering parity with phoskintime-vis (checklist)

Every cross-cutting feature of phoskintime-vis @ `493e9bd`, implemented the same way (same module, adapted). Status:
**planned** → **done (PR #n)**; this table is updated in every PR.

| # | Feature | phoskintime-vis implementation | kinopt-vis status |
|---|---|---|---|
| 1 | Panel registry with availability from bundle contents (tables, columns, arrays, min schema) | `panels/registry.ts`, `types.ts`, `availability.ts` | done (PR #4) |
| 2 | Panel card: title, ⋯ menu, "View data", copy deep link, notes, loading state | `panels/PanelCard.svelte`, `Loading.svelte`, `ui/RawRows.svelte` | done (PR #4) |
| 3 | Sections by scientific question, sidebar navigation | `ui/state.svelte.ts` `SECTIONS`, `Sidebar`, `SectionView` | done (PR #4): 11 sections |
| 4 | Global context bar driving dependent panels and the URL hash | `ui/ContextBar.svelte`, `hashFor`/`parseHash` | done (PR #4): site / kinase (+ protein for the DAG) |
| 5 | Inspector (bundle identity, sha256 badge and file list, panel definition) | `ui/Inspector.svelte` | done (PR #4) |
| 6 | Command palette (Ctrl/⌘+K: sections, panels, entities, actions) | `ui/CommandPalette.svelte`, `palette.ts` | done (PR #4): sections, panels, sites, kinases, actions |
| 7 | Help dialog and keyboard shortcuts (`?`, Ctrl/⌘+K, Tab order) | `ui/Help.svelte`, `App.svelte` keydown | done (PR #4) |
| 8 | Theming: light/dark, comfortable/compact density, design tokens, persisted | `app.css`, `state.svelte.ts` (localStorage) | done (PR #4) |
| 9 | Colour system: Okabe–Ito, viridis, RdBu; `setPlotDefaults` | `ui/palette.ts`, `App.svelte` | done (PR #4) |
| 10 | Bundled font (PKV Sans, OFL) for UI and exports, no font request | `assets/fonts`, `export/fonts.ts` | done (PR #4) |
| 11 | Open bundles: folder picker, zip, drag and drop, several bundles at once | `ui/Opener.svelte`, `sources/*` | done (PR #4) |
| 12 | Manifest validation with precompiled ajv validators (no eval; CSP) | `scripts/build-validators.mjs`, `contracts/*` | done (PR #4) |
| 13 | sha256 verification of every file | `model/bundle.ts` `verify`, `io/sha256.ts` | done (PR #4): before opening, with the contract checks (decision 3) |
| 14 | Parquet decode in a worker (hyparquet), null → NaN + validity, never 0 | `io/parquet.ts`, `workers/*` | done (PR #4) |
| 15 | `.npy` reader | `io/npy.ts` | done (PR #4) |
| 16 | Render queue (one panel per frame), table prefetch | `ui/renderQueue.ts`, `LoadedBundle.prefetch` | done (PR #4) |
| 17 | Fast canvas layers for large dot/line sets (`?fast=0` to disable) | `plot/fast/*`, `panels/shared/FastLines` | done (PR #10): `fit-gof` draws on canvas above 1000 points |
| 18 | Pan/zoom on scatter plots, "export current view" | `plot/zoom/*` | done (PR #10): `fit-site`, `fit-gof`, `fit-obs-vs-rec` |
| 19 | Exports: PNG (600 dpi), SVG, vector PDF (jsPDF + svg2pdf.js), CSV data, TikZ/PGFPlots; batch "export all" (zip); width fit check | `export/*`, `tikz/*` | done (PR #10): e2e for PNG/SVG/PDF/CSV provenance, UNVERIFIED mark, and SVG of every panel (fit check honoured) |
| 20 | Export provenance (bundle id, panel id, version in footers/metadata) | `export/formats.ts`, `compose.ts` | done (PR #4), with the UNVERIFIED mark (decision 3) |
| 21 | Run comparison A vs B (+ overlays), aligned by order hash, HTML report, CSV | `ui/Compare.svelte`, `derive/compare.ts`, `compare/*` | done (PR #14): A vs B with the same alignment rule, config diff, metrics, checks, objectives, weights, fits, knockouts; CSV and HTML report. Further open bundles are overlaid on the site fit (phoskintime-vis's extra overlays) |
| 22 | Accessibility: native `<dialog>`, WAI-ARIA menus/listbox/combobox, AA contrast tokens, axe in e2e (light + dark, every section) | `ui/*`, `tests/e2e/ui.spec.ts` | done (PR #4): axe on every panel section, light and dark, Chromium and Firefox |
| 23 | Perf spans for timing tests | `perf/spans.ts` | done (PR #4) |
| 24 | Single-file offline build (`vite build --mode single`, vite-plugin-singlefile), strict CSP, size budget 2.5 MB | `vite.config.ts`, `index.html` | done (PR #4): 1.38 MB; CSP without network (connect-src self/blob/data) |
| 25 | Pages build with demo bundle | `vite build`, `scripts/copy-demo.mjs`, `pages.yml` | done (PR #15): `publish.yml` deploys the demo (three synthetic runs) on every `v*` tag with the release; e2e serves the build and checks it requests nothing outside its origin |
| 26 | Unit tests (vitest, node env), parity tests against the producer's own code | `tests/unit`, `tests/parity`, `tests/reference` | done (PR #11): engine vs the bundle tables of both fixtures and vs 17 KinOpt-computed scenarios (max relative error 6.2e-16); CI recomputes the reference with kinopt==0.11.0 |
| 27 | E2E (Playwright, Chromium + Firefox, `file://`), downloads, axe | `playwright.config.ts`, `tests/e2e` | done (PR #4), with the no-network assertion |
| 28 | Lint (eslint) and type check (`svelte-check --fail-on-warnings`) | `eslint.config.js`, `tsconfig.json` | done (PR #4) |
| 29 | CI jobs as in phoskintime-vis | `.github/workflows/ci.yml` | done (PR #4) + fixtures job |
| 30 | Visual snapshot tests | `tests/visual` | not planned for v0.1.0 (phoskintime-vis's are host-specific PNGs; e2e + axe cover rendering) — to revisit |
| 31 | What-if | engine over HTTP (`ui/WhatIf.svelte`) | done (PR #14), in the browser from `resim/` (§4): edits, kinase / edge knockouts, inhibition, other starts, transform; fit (SSE, RMSE, pooled R², equal to the workbook at baseline), constraint flags, scenario in the URL |

## 9. Final sections and panels (after the plotting audit)

This list supersedes §2's panel ids and §3's order where they differ. Sources per panel are in `PLOT_AUDIT.md`
(A = existing plot ids, B = new). Every panel is a registry entry rendered in a `PanelCard`, built from the
phoskintime-vis plot wrappers (`src/lib/plot`), with the pattern named (R reuse, A adapt, N new from the same marks).
Status is tracked in `PLOT_AUDIT.md` §C.

| # | Section (`id`) | Panels (component basis) |
|---|---|---|
| 1 | Overview (`overview`) | done (PR #4) |
| 2 | Inputs & coverage (`inputs`) | done (PR #4) |
| 3 | Fit quality (`fit`) | done (PR #4): 11 sections |
| 4 | Kinase activities (`activity`) | done (PR #4): site / kinase (+ protein for the DAG) |
| 5 | α / β weights (`weights`) | done (PR #4) |
| 6 | Contributions & knockouts (`control`) | done (PR #4): sections, panels, sites, kinases, actions |
| 7 | Network (`network`) | done (PR #4) |
| 8 | Starts & identifiability (`starts`) | done (PR #4) |
| 9 | Diagnostics (`diag`) | done (PR #4) |
| 10 | Compare (`compare`) | done (PR #4) |
| 11 | What-if (`whatif`) | done (PR #4) |

Context bar: site and kinase (§3), plus a protein selector for `net-control-dag`.
