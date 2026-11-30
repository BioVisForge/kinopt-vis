# kinopt-vis: mapping memo (Phase 0)

Status: **proposal, awaiting approval**. Nothing is implemented yet.

Sources read (read only, nothing changed):

| Source | Ref | Used for |
|---|---|---|
| phoskintime-vis | `main` @ `493e9bd6ed8b51b810459b62414c391141ebf5f4` (0.2.0 + handoff) | code to take over or adapt |
| KinOpt | `main` @ `1ced654e254fc56a65c565271ca8280b4ee8c27b` (read with `git show main:…`; the working tree is on `release/0.11.0-defaults` and was not touched) | contract `contracts/kinopt/1.0/`, `docs/Documentation/bundle.md`, `kinopt/analysis/FIGURES.md`, `kinopt/analysis/network.py`, `kinopt/bundle/build.py`, notebook 10 |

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
| `contracts/phoskintime/` | X | Replaced by a vendored copy of `contracts/kinopt/1.0/` (byte-identical, with its source commit in `contracts/kinopt/1.0/SOURCE.md`). |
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
| `transforms/gof.ts` | A | Keep `robustSigma`/`networkGof`; drop `protwiseGofOffsets`. |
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
| 5 | `multistart` (core) | `diag-multistart` | diag | A Multistart | Objective by start (ranked), success, residual, accepted, selected. Unknown extra columns (e.g. `kkt_passed` in later 1.x) shown in its data view. |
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

**Tables with no view: none of the 28.** `edge_load` and `network_nodes` have small panels of their own but mostly
feed others (decomposition top-k, node size). Tables a newer 1.x bundle adds (for example `prediction_check`, which the
local reference bundle and KinOpt's `release/0.11.0-defaults` branch have but `main`'s contract does not) are listed
under Diagnostics → "Other tables" with the generic data view and the manifest's column info; a dedicated panel follows
once the contract on `main` includes them.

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
changing input series. `metrics` values are shown in what-if only for those the parity test reproduces exactly from
`observed` and `estimated` (to be checked in Phase 1; any that do not match are left out, not approximated).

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

### 5.1 Fixtures

- `tests/fixtures/make_fixtures.sh`: installs KinOpt at the pinned commit in a throwaway venv, runs
  `kinopt example` + `kinopt run` (4 starts) in a neutral temp folder, copies the zip and the unzipped folder to
  `tests/fixtures/synthetic/`, and writes the mutated copies below with pyarrow. All values are KinOpt's synthetic
  example (seeded random numbers); no real data.
- Committed: the bundle (~57 KB zip + folder) and the mutated variants, plus `tests/fixtures/SOURCE.md` (KinOpt commit,
  command, date). Committing keeps CI free of Python and KinOpt's scientific stack and makes every test
  deterministic; the trade-off is that refreshing the fixtures is a manual script run (open question 1).
- The manifest's `config` holds absolute input paths; the script runs in `/tmp/kinopt-example` so the fixture contains
  no user paths.
- The real reference bundle (`KinOpt/results_v0.11.0_reference/`) is used only by an opt-in local check
  (`KINOPT_REAL_BUNDLE=… npm run test:local`), never copied into the repo; `.gitignore` gets `*.kinopt.zip` outside
  `tests/fixtures/`.

### 5.2 Unit tests (vitest)

Loader and validation:

| Case | Expected |
|---|---|
| valid synthetic bundle, as folder and as zip, and nested inside an extra top folder | opens; 28 tables; sha256 verified; no notices |
| tampered file (one byte of a Parquet table changed, manifest unchanged) | opens; verify state `mismatch`, the file named; panels using it show the warning |
| unlisted file added | bundle flagged invalid (KinOpt's rule), file named |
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

### 5.3 Component tests

Vitest with `@testing-library/svelte` and jsdom would be new dev dependencies (phoskintime-vis has none: its panels are
tested end to end). Proposed instead, with no new dependency: panels are tested in Playwright against the built app
(each panel renders, its "View data" rows equal the source table, nulls appear as empty cells, selection in the context
bar updates it). Open question 2 if you prefer jsdom component tests.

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

- Jobs: Lint and type check; Unit and parity tests; Build (single file + pages, size printed; budget 2.5 MB as in
  phoskintime-vis); End-to-end. All required to be green before merge.
- Dependabot: add the `npm` ecosystem in the first PR that adds `package.json`.
- GitHub Pages: `pages.yml` builds `dist/` + the synthetic bundle and deploys on push to `main` and by hand (no tags);
  it needs Pages set to "GitHub Actions" in the repository settings.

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

## 7. Open questions

1. Fixtures: commit the KinOpt-generated synthetic bundle and the scenario reference (recommended), or generate them in
   CI by installing KinOpt from GitHub at the pinned commit (slower CI; needs KinOpt's scientific stack)?
2. Component tests: Playwright against the built app (no new dependency, recommended), or vitest + jsdom +
   `@testing-library/svelte` (new dev dependencies)?
3. Invalid-but-readable bundles (sha256 mismatch, unlisted file, unlisted missing table): open with a red "invalid"
   banner (recommended, matches phoskintime-vis), or refuse?
4. The ruleset on `main` requires a PR but no status checks. Should the CI job names be added as required checks
   once they exist (a repository setting, yours to change)?
5. `prediction_check` and the extra `multistart` columns are on KinOpt's release branch, not `main`. Vendor `main`'s
   contract now and add them when they land on `main` (recommended)?
6. Branding: a new kinopt-vis logo/wordmark, or text only for now (recommended: text only; the PKV Sans font is kept)?
