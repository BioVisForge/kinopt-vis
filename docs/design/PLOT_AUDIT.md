# Plotting audit (Phase 0 extension)

Status: done before Phase 1; mapped onto sections and panels in `MAPPING.md` §9.

Sources (read only, with `git show` / `git grep`): KinOpt `release/0.11.0-defaults` @ `fee1b11` (the pinned producer,
"R") and the tag `v0.10.0` ("V", the last release with the Streamlit app and the figure scripts).

Verdicts: **keep** (redraw as it was), **adapt** (same question, better encoding), **replace** (another chart answers the
question better), **drop** (with the reason). Every kept, adapted or replacing plot has a panel id; "done/open" status
is tracked in the coverage table at the end and updated in every PR.

How plots are produced in R (`kinopt/api.py`): `plots=True` → C1–C6; constraint plots C20–C21 always;
`fit_analysis=True` → C7–C19; the 0.11 GUI draws no charts. All postfit plots hard-code 14 time columns
(`postfit.py:46`); the viewer takes the time grid from the data.

## A. Existing plots

### A.1 Core package (R)

| Id | Source | What it shows | Data → bundle | Verdict | Panel |
|---|---|---|---|---|---|
| C1 | `local/exporter/plotout.py:40` `plot_fits_for_gene` | Per gene: observed (dashed, squares) and estimated (solid) per psite, split into first 7 points and all points | observed, estimated | **adapt**: one panel per site (or all sites of a protein), symlog/linear time toggle instead of the fixed index split, residual strip under it | `fit-site` |
| C2 | `plotout.py:135` `plot_cumulative_residuals` | cumsum(observed − estimated) vs time per psite | observed − estimated | **adapt**: a mode of the residual diagnostics, all sites or the selected one | `fit-resid-diag` |
| C3 | `plotout.py:165` `plot_autocorrelation_residuals` | ACF per psite (statsmodels, band α = 0.03) | observed − estimated | **adapt**: ACF with Bartlett band, as statsmodels; per site and pooled | `fit-resid-diag` |
| C4 | `plotout.py:191` `plot_histogram_residuals` | residual histogram (20 bins) + KDE per psite | observed − estimated | **adapt**: histogram + KDE (existing `transforms/kde.ts`) per site and pooled | `fit-resid-diag` |
| C5 | `plotout.py:220` `plot_qqplot_residuals` | normal Q-Q per psite | observed − estimated | **adapt**: Q-Q with a robust reference line; per site and pooled | `fit-resid-diag` |
| C6 | `plotout.py:242` `plot_multistart_summary_runtime_overlay` | objective vs rank, colour = runtime, failed/violating starts faded | convergence | **adapt**: rank plot coloured by status (accepted / not converged / constraint / KKT failed), runtime as an optional colour, selected start ringed, log or linear y | `ms-rank` |
| C7 | `fitanalysis/helpers/postfit.py:27` `goodnessoffit` | observed vs fitted, y = x and ±1.96σ / ±2.576σ with σ = std(observed); genes labelled at first outlier; colour per gene | observed, estimated | **adapt**: same bands (phoskintime-vis `protwiseGofOffsets`, which is the same rule), selected site highlighted instead of 20 gene colours, brush to list points | `fit-gof` |
| C8 | `postfit.py:133` (in `goodnessoffit`) | KL(obs ‖ fit) per gene after scaling each series to sum 1 | observed, estimated | **drop**: KL needs non-negative series; with 0.11's default `prediction_transform = "none"` predictions can be negative (KinOpt now flags them in `prediction_check`). Replaced by R² / RMSE per site and the Fréchet distance | `fit-site-metrics`, `fit-frechet` |
| C9 | `postfit.py:217/248` `perform_pca`/`plot_pca` | 1-component PCA of each α (per gene) and β (per kinase) value | edge_weights, regulator_weights | **drop**: a 1-D PCA of one scalar is its z-score; it carries no information the weight plots do not show directly | — (`w-dist`) |
| C10 | `postfit.py:292` `perform_tsne` | 1-D t-SNE of the same scalars | same | **drop**: same reason; t-SNE of a scalar only reorders points | — (`w-dist`) |
| C11 | `postfit.py:347` | KDE of α and of β on one axis | edge_weights, regulator_weights | **replace**: α ∈ [0, 1] and β ∈ [lower, upper] on one axis hide both; separate ECDF + strip per family, bounds marked | `w-dist` |
| C12 | `postfit.py:359` | box plot α vs β | same | **replace** by `w-dist` (same reason) | `w-dist` |
| C13 | `postfit.py:371` | ECDF of α and β | same | **adapt** into `w-dist` (separate panels per family) | `w-dist` |
| C14 | `postfit.py:389` | split violin per gene (α) / kinase (β) | same | **replace**: per-site α composition (stacked bars) and per-kinase signed β answer "which weights" better than densities of a handful of values | `w-alpha-site`, `w-beta` |
| C15 | `postfit.py:408` | residual heatmap, rows labelled by gene only, viridis | observed − estimated | **adapt**: rows protein:psite, diverging RdBu centred at 0, nulls empty | `fit-heatmap` |
| C16 | `postfit.py:427` | residual variance per time point, top 5 highlighted | observed − estimated | **adapt**: per time point bias, variance and MAE in one panel (metric toggle) | `fit-resid-time` |
| C17 | `postfit.py:451` | mean |residual| per time point, extremes marked | same | **adapt** into `fit-resid-time` | `fit-resid-time` |
| C18 | `postfit.py:475` | signed residual sum per row, sorted, top/bottom 5 coloured | same | **adapt**: per site signed sum and RMSE, sorted, selected site highlighted | `fit-resid-site` |
| C19 | `postfit.py:504` `create_sankey_from_network` | Plotly Sankey kinase → gene (psite dropped), width |α|·100; colour mapping broken | edge_weights | **replace** by the kinase → site network (keeps the psite, signed colouring) | `net-alpha` |
| C20 | `optimality/checks.py:68` `plot_constraint_residuals` | log bars |Σα−1| per site and |Σβ−1| per kinase vs tolerance | constraint_checks | **adapt**: all four checks (sums and bounds) with their own tolerances, log x, failed first | `diag-constraints` |
| C21 | `checks.py:97` `plot_observed_range` | per protein min–max of observed with the mean | observed | **adapt**: per site range and mean, plus missing points, in the input-coverage section | `in-range` |
| C22 | `app/static/app.js` (0.11 GUI) | no charts: stat tiles (objective, SSE, R², starts converged, constraint checks passed, KKT passed, negative-prediction sites) and tables | metrics, multistart, constraint_checks, kkt_conditions, prediction_check | **keep** as Overview tiles | Overview |

### A.2 Former app (V, `app/kinopt.py`) and scripts (V, `scripts/`)

| Id | Source | Verdict | Panel |
|---|---|---|---|
| A1 / S1 | `fig_bar_kinase_control_load` / `kinopt_network_viz.py:138` | **keep** (top 25, horizontal) | `ctl-load` |
| A2 / S2 | `fig_scatter_breadth_vs_load` | **keep** (labels above the load threshold, default 1.0, adjustable) | `ctl-breadth-load` |
| A3 / S3 | `fig_scatter_boundpressure_vs_load` | **keep** | `ctl-pressure-load` |
| A4 / S4 | `fig_target_dominance_distribution` (S4 drew it as a density line) | **keep** as a histogram (35 bins, density) | `ctl-fragility-dist` |
| A5 / S5 | `fig_fragile_targets_bar` | **keep** (top 25, x [0, 1.05], "dominant (n = k)" labels as S5) | `ctl-fragile-top` |
| A6 / S6 | `fig_obs_vs_reconstructed` (labels inside the band) / S6 (labels outside) | **adapt**: both label rules as a toggle (inside = the bundle's `labelled`; outside = largest `perp_dist` with `in_band` false) | `fit-obs-vs-rec` |
| A7 / S7 | `fig_knockout_distribution` | **keep** (45 bins, density, rule at 0, "activating → / ← suppressing" note) | `ko-dist` |
| A8, A9 / S8 | `fig_knockout_top_edges` | **adapt**: 20 largest positive / 20 most negative, each side only its sign (the app's "20 smallest" mixed signs when there are fewer than 40 edges), "site ← kinase" | `ko-top` |
| A10 | `fig_ko_heatmap` + `build_ko_heatmap_matrix` | **adapt**: NaN cells empty (the app drew 0); metric toggle ΔAUC / Δpeak — the bundle has only ΔAUC, Δpeak is recomputed from `knockouts` with KinOpt's `knockout_matrix` rules (parity-tested on ΔAUC against the bundle) | `ko-matrix` |
| A11 | `fig_timeseries_kinase` | **keep** (all kinases, selected highlighted) | `act-lines` |
| A12 | `fig_timeseries_target_decomp` | **keep**: observed, predicted sum (Σ `contributions`, plus the run's transform when it is not "none"), top-k contributions by `edge_load.rank_in_target` (k = 8, adjustable). (`reconstruction` is a pass/fail check, not this series.) | `ctl-decomposition` |
| A13–A15 | gravis alpha network, activating / suppressing subsets | **adapt**: one graph with a sign filter, edge mode α or |ΔAUC|, kinase / protein / min |α| filters, as the app's sidebar | `net-alpha` |
| A16 / S9 | `build_egfr_control_dag` / `plot_egfr_control_logic_dag` | **adapt**: any protein as root (approved), recomputed from `knockouts` with KinOpt's rules; layered layout as S9 (◆ protein → ● sites → ■ kinases), solid/dashed by sign | `net-control-dag` |
| S10 | `make_kinopt_diagram.py` (model schematics) | **replace** by the model equation and constraints from `resim/model.json`, shown in the Overview and the Inspector; schematics belong in KinOpt's docs | Overview "Model" card |
| — | app tables: activity summary, dominance, load, knockout effects, heatmap-edge download, overview metrics | **keep** as data views / tables | `act-summary`, `ctl-dominance`, `ctl-load`, `ko-site`, `ko-matrix`, Overview |

### A.3 Tutorial notebooks (R)

They plot the in-memory toy problem, not a bundle.

| Id | Notebook | Verdict | Panel |
|---|---|---|---|
| N1 | 01 raw input series (symlog x) | **adapt**: availability and values of every fitted site and every kinase series (the full input1 is only a provenance CSV) | `in-availability`, `act-series` |
| N2 | 04 parameter count α vs β | **drop** as a chart: two numbers, shown in the Overview | Overview |
| N3 | 05 observed vs estimated at the *starting* parameters | **drop**: start-point predictions are not stored; what-if "load start *i*" shows each start's *fitted* prediction | (`whatif`) |
| N4 | 06 optimized value vs flat parameter index | **replace** by `ms-spread` (per parameter, all starts) and `w-alpha-site` / `w-beta` | `ms-spread` |
| N5 | 07 observed vs estimated scatter | covered by `fit-gof` | `fit-gof` |
| N6 | 07 residual vs time per site | covered by `fit-resid-diag` | `fit-resid-diag` |
| N7 | 07 residual histogram, cumulative residuals | covered by `fit-resid-diag` | `fit-resid-diag` |
| N8 | 08 log violation bars vs tolerance | covered by `diag-constraints` | `diag-constraints` |
| N9 | 09 scatter + violation bars | covered by `fit-gof`, `diag-constraints` | — |

### A.4 Docs images (R)

| File | Verdict |
|---|---|
| `docs/assets/images/banner.png`, `phoskintime_problem.png`, `docs/assets/brand/*` | **drop** (artwork, no run data) |
| `docs/assets/gif/optimization_run.gif` | **drop**: a 3-objective evolutionary run that KinOpt does not perform and no KinOpt code produces (worth removing from KinOpt's docs; not referenced) |
| `docs/assets/video/kinopt-app.*` | **drop** (screen recording of the GUI) |

## B. Missing plots

| Id | Question it answers | Bundle table(s) | Panel | Section |
|---|---|---|---|---|
| B1 | How well is each site fitted, and where in time does it miss? | observed, estimated | `fit-site` (fit + residual strip) | fit |
| B2 | Are residuals structured across sites and time (bias, autocorrelation, heavy tails)? | observed, estimated | `fit-resid-diag`, `fit-resid-time`, `fit-resid-site`, `fit-heatmap` | fit |
| B3 | Which sites are fitted well or badly? R² (1 − SS_res/SS_tot, the definition of KinOpt's "R-squared" metric) and RMSE per site | observed, estimated | `fit-site-metrics` | fit |
| B4 | How is each site's α split over its kinases? (stacked composition, sorted by dominant share; a simplex/ternary view only makes sense for sites with exactly 3 kinases, so it is not added) | edge_weights | `w-alpha-site` | weights |
| B5 | How does each kinase weigh its protein row against its sites, and with which sign? (signed β per component, and the share of Σ|β| from the protein row) | regulator_weights | `w-beta` | weights |
| B6 | Which α sit at a vertex of the simplex (α = 0 or α = 1)? Site × kinase matrix coloured zero / interior / one (tolerance 1e-8) | edge_weights | `w-vertex` | weights |
| B7 | Do the starts reach the same objective? Sorted objective by rank | multistart, convergence | `ms-rank` | starts |
| B8 | Which weights are determined and which vary freely? Range of each α / β over the near-best accepted starts (objective within δ of the best, δ adjustable), sorted by spread | multistart_parameters, multistart | `ms-spread` | starts |
| B9 | Do near-best starts agree on each site's dominant kinase? Dominant kinase per site and start (computed with the resim engine from each start's α, β; parity-tested on the selected start against `target_dominance`), agreement fraction | multistart_parameters, multistart, resim/kinase_series | `ms-dominance` | starts |
| B10 | Does each start satisfy the optimality conditions? Per start: KKT stationarity (vs its tolerance), primal feasibility (`residual`), convergence, verdict | multistart (`kkt_stationarity`, `kkt_passed`, `residual`, `success`), convergence (`constr_violation`) | `ms-kkt` | starts |
| B11 | Does the selected solution satisfy each KKT condition and constraint? | kkt_conditions, kkt_multipliers, constraint_checks | `diag-kkt`, `diag-kkt-mult`, `diag-constraints` | diag |
| B12 | Did each start converge? status counts and convergence table | convergence, multistart | `ms-rank` (status colours), `ms-convergence` | starts |
| B13 | Which sites have negative predictions (meaningless phosphorylation levels)? | prediction_check | `diag-negative` | diag |
| B14 | How many kinases does each site have (and how many lack data), how many sites per kinase? | edge_weights, target_fragility (`n_kinases`, `n_missing_kinases`), kinase_load (`n_targets`) | `in-degree` | inputs |
| B15 | Which observations and kinase series are missing, per series and time point? | observed (null `value`), resim/kinase_series (null `value`), kinase_site_detail (`has_timeseries`) | `in-availability` | inputs |
| B16 | How do two runs differ (e.g. `clip` vs `none`, two seeds, two versions)? objective and metrics, α/β A vs B scatter and deltas, fits overlaid, knockout ΔAUC, checks | all of the above, two bundles | Compare sections | compare |
| B17 | What happens if a kinase is knocked out or α/β change? baseline vs modified, difference shaded | edge_weights, regulator_weights, resim/*, observed, multistart_parameters | What-if | whatif |

Considered and not added: KL divergence (C8, reason above); embeddings of α/β (C9–C10); parameter-index scatter
(N4); a ternary α view (B4); objective landscape plots (no per-iteration history in the bundle).

Limits found (no contract change needed for the viewer; filed on KinOpt):

- Per-start KKT: the bundle has stationarity and a verdict per start, but dual feasibility and complementary
  slackness only for the selected start (`kkt_conditions`). `ms-kkt` shows what is stored; per-start values of all four
  conditions would be an additive 1.x column set in `multistart`: [bibymaths/KinOpt#17](https://github.com/bibymaths/KinOpt/issues/17).
- 0.10.0 vs 0.11.0: `kinopt bundle` reads results folders of 0.11 or later, so a 0.10.0 run has no bundle to compare.
  The comparison works for any two 1.x bundles (e.g. `clip` vs `none`, which is how the tests exercise it):
  [bibymaths/KinOpt#18](https://github.com/bibymaths/KinOpt/issues/18) (low priority).

## C. Coverage (updated in every PR)

| Plot | Panel | Status |
|---|---|---|
| C1, B1 | `fit-site` | done (PR #10) |
| C2–C5, N6, N7, B2 | `fit-resid-diag` | done (PR #10) |
| C16, C17 | `fit-resid-time` | done (PR #10) |
| C18 | `fit-resid-site` | done (PR #10) |
| C15 | `fit-heatmap` | done (PR #10) |
| C7, N5 | `fit-gof` | done (PR #10) |
| B3 | `fit-site-metrics` | done (PR #10) |
| A6 / S6 | `fit-obs-vs-rec` | done (PR #10) |
| (curve_similarity) | `fit-frechet` | done (PR #10) |
| C21 | `in-range` | done (PR #10) |
| B14 | `in-degree` | done (PR #10) |
| N1, B15 | `in-availability` | done (PR #10) |
| A11 | `act-lines` | done (PR #11) |
| — | `act-heatmap`, `act-summary`, `act-site-detail`, `act-series` | done (PR #11) |
| C11–C13 | `w-dist` | done (PR #11) |
| C14, B4 | `w-alpha-site` | done (PR #11) |
| B5 | `w-beta` | done (PR #11) |
| B6 | `w-vertex` | done (PR #11) |
| — | `w-alpha-matrix`, `w-bound-pressure` | done (PR #11) |
| A12 | `ctl-decomposition` | done (PR #12) |
| A1 / S1, A2 / S2, A3 / S3 | `ctl-load`, `ctl-breadth-load`, `ctl-pressure-load` | done (PR #12) |
| A4 / S4, A5 / S5 | `ctl-fragility-dist`, `ctl-fragile-top` | done (PR #12) |
| — | `ctl-dominance`, `ctl-edge-load` | done (PR #12) |
| A7 / S7, A8 / A9 / S8 | `ko-dist`, `ko-top` | done (PR #12) |
| A10 | `ko-matrix` | done (PR #12) |
| — | `ko-site` | done (PR #12) |
| C19, A13–A15 | `net-alpha` | done (PR #12) |
| A16 / S9 | `net-control-dag` | done (PR #12) |
| — | `net-degree` | done (PR #12) |
| C6, B7, B12 | `ms-rank`, `ms-convergence` | done (PR #13) |
| N4, B8 | `ms-spread` | done (PR #13) |
| B9 | `ms-dominance` | done (PR #13) |
| B10 | `ms-kkt` | done (PR #13) |
| C20, N8, B11 | `diag-constraints` | done (PR #4) |
| B11 | `diag-kkt`, `diag-kkt-mult`, `diag-reconstruction` | done (PR #10) |
| B13 | `diag-negative` | done (PR #10) |
| C22, N2, S10 | Overview | done (PR #4) |
| B16 | Compare | done (PR #14) |
| B17 | What-if | done (PR #14) |
| C8, C9, C10, N3, docs images | — | dropped (reasons above) |
