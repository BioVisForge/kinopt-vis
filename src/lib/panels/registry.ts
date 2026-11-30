/**
 * Panel registry. Each panel declares the tables/columns it needs, the minimum schema version and its source:
 * the KinOpt function that computes its data and the plotting-audit ids it covers (docs/design/PLOT_AUDIT.md).
 * Panels are enabled by what a bundle contains. (Structure from phoskintime-vis, see NOTICE.)
 */
import type { PanelDef, Requirement } from './types'
import Degree from './inputs/Degree.svelte'
import Availability from './inputs/Availability.svelte'
import Range from './inputs/Range.svelte'
import Site from './fit/Site.svelte'
import Gof from './fit/Gof.svelte'
import ResidDiag from './fit/ResidDiag.svelte'
import ResidTime from './fit/ResidTime.svelte'
import ResidSite from './fit/ResidSite.svelte'
import FitHeatmap from './fit/Heatmap.svelte'
import SiteMetrics from './fit/SiteMetrics.svelte'
import ObsVsRec from './fit/ObsVsRec.svelte'
import Frechet from './fit/Frechet.svelte'
import ActLines from './activity/Lines.svelte'
import ActHeatmap from './activity/Heatmap.svelte'
import ActSeries from './activity/Series.svelte'
import ActSummary from './activity/Summary.svelte'
import ActSiteDetail from './activity/SiteDetail.svelte'
import AlphaSite from './weights/AlphaSite.svelte'
import AlphaMatrix from './weights/AlphaMatrix.svelte'
import Vertex from './weights/Vertex.svelte'
import Beta from './weights/Beta.svelte'
import WDist from './weights/Dist.svelte'
import BoundPressure from './weights/BoundPressure.svelte'
import Decomposition from './control/Decomposition.svelte'
import CtlEdgeLoad from './control/EdgeLoad.svelte'
import Dominance from './control/Dominance.svelte'
import FragilityDist from './control/FragilityDist.svelte'
import FragileTop from './control/FragileTop.svelte'
import LoadBar from './control/LoadBar.svelte'
import LoadBreadth from './control/LoadBreadth.svelte'
import LoadPressure from './control/LoadPressure.svelte'
import KoDist from './control/KoDist.svelte'
import KoTop from './control/KoTop.svelte'
import KoMatrix from './control/KoMatrix.svelte'
import KoSite from './control/KoSite.svelte'
import NetAlpha from './network/Alpha.svelte'
import NetDag from './network/Dag.svelte'
import NetDegree from './network/Degree.svelte'
import MsRank from './starts/Rank.svelte'
import MsConvergence from './starts/Convergence.svelte'
import MsSpread from './starts/Spread.svelte'
import MsDominance from './starts/Dominance.svelte'
import MsKkt from './starts/Kkt.svelte'
import Constraints from './diag/Constraints.svelte'
import Kkt from './diag/Kkt.svelte'
import KktMult from './diag/KktMult.svelte'
import Reconstruction from './diag/Reconstruction.svelte'
import Negative from './diag/Negative.svelte'
import OtherTables from './diag/OtherTables.svelte'

const OBS: Requirement = { table: 'observed', columns: ['entity', 'site', 'time', 'value'] }
const EST: Requirement = { table: 'estimated', columns: ['entity', 'site', 'time', 'value'] }
const FIT = [OBS, EST]
const ALPHA: Requirement = { table: 'edge_weights', columns: ['protein', 'psite', 'kinase', 'alpha'] }
const BETA: Requirement = { table: 'regulator_weights', columns: ['kinase', 'component', 'beta', 'lower', 'upper'] }
const KO: Requirement = { table: 'knockouts', columns: ['protein', 'psite', 'kinase', 'delta_auc_abs', 'delta_peak_abs', 'baseline_auc_abs', 'knockout_auc_abs', 'ko_rank_site'] }
const LOAD: Requirement = { table: 'kinase_load', columns: ['kinase', 'n_targets', 'total_load_auc_abs', 'frac_beta_at_bound'] }
const FRAG: Requirement = { table: 'target_fragility', columns: ['protein', 'psite', 'fragility', 'dominant_kinase', 'n_kinases'] }
const ACT: Requirement = { table: 'kinase_activity', columns: ['kinase', 'time', 'activity'] }

export const PANELS: PanelDef[] = [
  // ------------------------------------------------------------------ inputs & coverage
  { id: 'in-degree', topic: 'inputs', title: 'Kinases per site, sites per kinase', requires: [{ table: 'edge_weights', columns: ['protein', 'psite', 'kinase'] }], minSchema: '1.0',
    source: { fn: null, audit: ['B14'] },
    description: 'How many kinases each site has (and how many of them lack data), and how many sites each kinase reaches.', tikz: { columns: 2 }, component: Degree },
  { id: 'in-availability', topic: 'inputs', title: 'Data availability', requires: [OBS], minSchema: '1.0',
    source: { fn: null, audit: ['N1', 'B15'] },
    description: 'Which observed site values and kinase input series exist at each time point; missing values are marked, never filled.', tikz: { rowMm: 3.5 }, component: Availability },
  { id: 'in-range', topic: 'inputs', title: 'Observed range per site', requires: [OBS], minSchema: '1.0',
    source: { fn: 'kinopt.optimality.checks.plot_observed_range', audit: ['C21'] },
    description: 'Minimum to maximum of each site’s observed values with the mean, sorted by the mean.', tikz: { aspect: 0.55, options: { xRotate: 45 } }, component: Range },

  // ------------------------------------------------------------------ fit quality
  { id: 'fit-site', topic: 'fit', title: 'Observed vs estimated per site', requires: FIT, minSchema: '1.0',
    source: { fn: 'kinopt.local.exporter.plotout.plot_fits_for_gene', audit: ['C1', 'B1'] },
    description: 'Observed (dashed, squares) and estimated (solid) series of the selected site, or of every site of its protein, with the residuals underneath.', tikz: { aspect: 0.5, columns: 1 }, component: Site },
  { id: 'fit-gof', topic: 'fit', title: 'Goodness of fit', requires: FIT, minSchema: '1.0',
    source: { fn: 'kinopt.fitanalysis.helpers.postfit.goodnessoffit', audit: ['C7', 'N5'] },
    description: 'Every observed point against its estimate, with y = x and ±1.96 / ±2.576 × std(observed) bands; brush to list points.', tikz: { aspect: 1 }, component: Gof },
  { id: 'fit-resid-diag', topic: 'fit', title: 'Residual diagnostics', requires: FIT, minSchema: '1.0',
    source: { fn: 'kinopt.local.exporter.plotout (residual plots)', audit: ['C2', 'C3', 'C4', 'C5', 'N6', 'N7', 'B2'] },
    description: 'Histogram with KDE, normal Q-Q, autocorrelation and cumulative residuals, for all sites or the selected one.', tikz: { aspect: 0.7, columns: 2 }, component: ResidDiag },
  { id: 'fit-resid-time', topic: 'fit', title: 'Residuals by time point', requires: FIT, minSchema: '1.0',
    source: { fn: 'kinopt.fitanalysis.helpers.postfit (variance_residuals, error_trends)', audit: ['C16', 'C17', 'B2'] },
    description: 'Bias, variance and mean |residual| across sites at each time point.', tikz: { aspect: 0.55 }, component: ResidTime },
  { id: 'fit-resid-site', topic: 'fit', title: 'Residuals by site', requires: FIT, minSchema: '1.0',
    source: { fn: 'kinopt.fitanalysis.helpers.postfit (residual_profiles)', audit: ['C18', 'B2'] },
    description: 'Signed residual sum or RMSE per site, sorted.', tikz: { rowMm: 4 }, component: ResidSite },
  { id: 'fit-heatmap', topic: 'fit', title: 'Site × time heatmap', requires: FIT, minSchema: '1.0',
    source: { fn: 'kinopt.fitanalysis.helpers.postfit (time_residuals)', audit: ['C15', 'B2'] },
    description: 'Residual (diverging, centred at 0), observed or estimated value for every site and time point; missing values are empty cells.', tikz: { rowMm: 3.8 }, component: FitHeatmap },
  { id: 'fit-site-metrics', topic: 'fit', title: 'R² and RMSE per site', requires: FIT, minSchema: '1.0',
    source: { fn: null, audit: ['B3'] },
    description: 'Which sites are fitted well or badly: per-site R² (1 − SS_res/SS_tot about the site mean) and RMSE, worst first.', tikz: { rowMm: 4, columns: 2 }, component: SiteMetrics },
  { id: 'fit-obs-vs-rec', topic: 'fit', title: 'Observed vs reconstructed magnitude', requires: [{ table: 'observed_vs_reconstructed', columns: ['protein', 'psite', 'obs_auc_abs', 'pred_auc_abs', 'perp_dist', 'in_band', 'labelled', 'band_offset'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.observed_vs_reconstructed', audit: ['A6', 'S6'] },
    description: 'Observed against reconstructed |AUC| per site, with y = x ± band offset; labels inside the band (app) or outside (script).', tikz: { aspect: 1 }, component: ObsVsRec },
  { id: 'fit-frechet', topic: 'fit', title: 'Curve similarity (Fréchet)', requires: [{ table: 'curve_similarity', columns: ['protein', 'psite', 'frechet', 'frechet_bucket', 'has_nan'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.curve_similarity', audit: ['curve_similarity'] },
    description: 'Discrete Fréchet distance between each site’s observed and estimated curve, largest first, by quantile bucket.', tikz: { rowMm: 4 }, component: Frechet },

  // ------------------------------------------------------------------ kinase activities
  { id: 'act-lines', topic: 'activity', title: 'Kinase activity a_k(t)', requires: [ACT], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.kinase_activity', audit: ['A11'] },
    description: 'a_k(t) = Σ_j β_kj X_kj(t) of every kinase over time; the kinase chosen in the context bar is highlighted.', tikz: { aspect: 0.55 }, component: ActLines },
  { id: 'act-heatmap', topic: 'activity', title: 'Kinase × time activity', requires: [ACT], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.kinase_activity', audit: ['A11'] },
    description: 'All activities at once, diverging around 0 (negative β can make an activity negative).', tikz: { rowMm: 4 }, component: ActHeatmap },
  { id: 'act-series', topic: 'activity', title: 'Input series of a kinase', requires: [{ table: 'kinase_series', columns: ['kinase', 'component', 'time', 'value'] }, BETA], minSchema: '1.0',
    source: { fn: 'kinopt bundle (resim/kinase_series)', audit: ['N1'] },
    description: 'The input series X_kj(t) of the selected kinase’s protein row and sites, labelled with their β.', tikz: { aspect: 0.55, options: { legend: 'bottom' } }, component: ActSeries },
  { id: 'act-summary', topic: 'activity', title: 'Activity summary', requires: [{ table: 'kinase_activity_summary', columns: ['kinase', 'latent_auc_abs', 'latent_peak_abs', 'frac_beta_at_bound'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.kinase_activity_summary', audit: ['A1 table', 'kinase_activity_summary'] },
    description: 'Per kinase: |AUC| and peak of the activity, β at bounds, top component (the former activity-summary CSV).', tikz: { rowMm: 4.5 }, component: ActSummary },
  { id: 'act-site-detail', topic: 'activity', title: 'β-site detail of a kinase', requires: [{ table: 'kinase_site_detail', columns: ['kinase', 'psite', 'beta', 'beta_at_bound', 'has_timeseries', 'importance_share'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.kinase_site_detail', audit: ['A app drilldown'] },
    description: 'The selected kinase’s components: share of the activity’s |AUC|, β, at bound, with or without a series.', tikz: { rowMm: 6 }, component: ActSiteDetail },

  // ------------------------------------------------------------------ α / β weights
  { id: 'w-alpha-site', topic: 'weights', title: 'α composition per site', requires: [ALPHA], minSchema: '1.0',
    source: { fn: null, audit: ['C14', 'B4'] },
    description: 'Stacked α of each site’s kinases (Σ = 1), single-driver sites first.', tikz: { rowMm: 4.5, options: { legend: 'bottom' } }, component: AlphaSite },
  { id: 'w-alpha-matrix', topic: 'weights', title: 'α matrix (kinase × site)', requires: [ALPHA], minSchema: '1.0',
    source: { fn: null, audit: ['edge_weights'] },
    description: 'α of every edge on a kinase × site grid; empty cells have no edge.', tikz: { rowMm: 4.5 }, component: AlphaMatrix },
  { id: 'w-vertex', topic: 'weights', title: 'α at the simplex vertices', requires: [ALPHA], minSchema: '1.0',
    source: { fn: null, audit: ['B6'] },
    description: 'Which α are 0, 1 or in between: the boundary pattern of the solution (vertex solutions).', tikz: { rowMm: 4.5 }, component: Vertex },
  { id: 'w-beta', topic: 'weights', title: 'β per kinase component', requires: [BETA], minSchema: '1.0',
    source: { fn: null, audit: ['C14', 'B5'] },
    description: 'Signed β with its bounds, at-bound components marked; share of Σ|β| on the protein row vs the sites.', tikz: { rowMm: 4.5, columns: 1 }, component: Beta },
  { id: 'w-dist', topic: 'weights', title: 'Distributions of α and β', requires: [ALPHA, BETA], minSchema: '1.0',
    source: { fn: 'kinopt.fitanalysis.helpers.postfit.additional_plots', audit: ['C11', 'C12', 'C13'] },
    description: 'ECDF of α and of β, each on its own scale, with every value marked.', tikz: { aspect: 0.7, columns: 2 }, component: WDist },
  { id: 'w-bound-pressure', topic: 'weights', title: 'β at bounds per kinase', requires: [{ table: 'bound_pressure', columns: ['kinase', 'n_beta_sites', 'n_beta_at_lower', 'n_beta_at_upper', 'frac_beta_at_bound'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.bound_pressure', audit: ['bound_pressure', 'A3'] },
    description: 'β components at the lower bound, the upper bound or inside, per kinase.', tikz: { rowMm: 4.5 }, component: BoundPressure },

  // ------------------------------------------------------------------ contributions & knockouts
  { id: 'ctl-decomposition', topic: 'control', title: 'Target reconstruction and contributions', requires: [{ table: 'contributions', columns: ['protein', 'psite', 'kinase', 'time', 'contribution'] }, { table: 'edge_load', columns: ['protein', 'psite', 'kinase', 'rank_in_target'] }, OBS], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.contributions, edge_load', audit: ['A12'] },
    description: 'Observed, predicted (Σ contributions with the run’s transform) and the top-ranked contributions α_ik a_k(t) of the selected site.', tikz: { aspect: 0.6, options: { legend: 'bottom' } }, component: Decomposition },
  { id: 'ctl-edge-load', topic: 'control', title: 'Edge load of a site', requires: [{ table: 'edge_load', columns: ['protein', 'psite', 'kinase', 'alpha', 'edge_load_auc_abs', 'rank_in_target'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.edge_load', audit: ['edge_load'] },
    description: '|AUC| of each kinase’s contribution to the selected site, ranked.', tikz: { rowMm: 6 }, component: CtlEdgeLoad },
  { id: 'ctl-dominance', topic: 'control', title: 'Dominant kinase per time window', requires: [{ table: 'target_dominance', columns: ['protein', 'psite', 'window', 'dominant_kinase', 'share'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.target_dominance', audit: ['target dominance CSV'] },
    description: 'Share of the dominant kinase per site, overall and in the early, mid and late windows, labelled with the kinase.', tikz: { rowMm: 5 }, component: Dominance },
  { id: 'ctl-fragility-dist', topic: 'control', title: 'Target control dominance distribution', requires: [FRAG], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.target_fragility', audit: ['A4', 'S4'] },
    description: 'Histogram of fragility, the overall share of each site’s dominant kinase.', tikz: { aspect: 0.6 }, component: FragilityDist },
  { id: 'ctl-fragile-top', topic: 'control', title: 'Most fragile targets', requires: [FRAG], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.target_fragility', audit: ['A5', 'S5'] },
    description: 'The 25 sites most dominated by one kinase, with the kinase and number of kinases.', tikz: { rowMm: 4.5 }, component: FragileTop },
  { id: 'ctl-load', topic: 'control', title: 'Kinase control load', requires: [LOAD], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.kinase_load', audit: ['A1', 'S1'] },
    description: 'Total activity each kinase routes to its targets, top 25.', tikz: { rowMm: 4.5 }, component: LoadBar },
  { id: 'ctl-breadth-load', topic: 'control', title: 'Kinase breadth vs control load', requires: [LOAD], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.kinase_load', audit: ['A2', 'S2'] },
    description: 'Number of targets against total load; kinases above a threshold labelled.', tikz: { aspect: 0.75 }, component: LoadBreadth },
  { id: 'ctl-pressure-load', topic: 'control', title: 'Constraint pressure vs control load', requires: [LOAD], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.kinase_load', audit: ['A3', 'S3'] },
    description: 'Fraction of β at a bound against total load.', tikz: { aspect: 0.75 }, component: LoadPressure },
  { id: 'ko-dist', topic: 'control', title: 'Distribution of knockout effects', requires: [KO], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.knockouts', audit: ['A7', 'S7'] },
    description: 'Histogram of ΔAUC over all edges: activating to the right, suppressing to the left.', tikz: { aspect: 0.55 }, component: KoDist },
  { id: 'ko-top', topic: 'control', title: 'Strongest activating and suppressing edges', requires: [KO], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.knockouts', audit: ['A8', 'A9', 'S8'] },
    description: 'The edges with the largest and the smallest ΔAUC.', tikz: { rowMm: 4.5, columns: 1 }, component: KoTop },
  { id: 'ko-matrix', topic: 'control', title: 'Kinase × target knockout heatmap', requires: [{ table: 'knockout_matrix', columns: ['kinase', 'protein', 'psite', 'kinase_order', 'target_order', 'effect', 'selected'] }, KO], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.knockout_matrix', audit: ['A10'] },
    description: 'Knockout effect of every kinase on every target (ΔAUC from the bundle, or Δpeak recomputed), diverging around 0; empty cells have no edge.', tikz: { rowMm: 4.5 }, component: KoMatrix },
  { id: 'ko-site', topic: 'control', title: 'Knockouts of a site', requires: [KO], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.knockouts', audit: ['A app side table'] },
    description: 'ΔAUC of removing each kinase of the selected site, largest first.', tikz: { rowMm: 6 }, component: KoSite },

  // ------------------------------------------------------------------ network
  { id: 'net-alpha', topic: 'network', title: 'Kinase → target network', requires: [{ table: 'network_edges', columns: ['kinase', 'target', 'alpha', 'delta_auc_abs', 'sign', 'weight'] }, { table: 'network_nodes', columns: ['node', 'kind', 'is_dominant', 'degree'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.network_edges, network_nodes', audit: ['A13', 'A14', 'A15', 'C19'] },
    description: 'Every edge from kinase to target, width by |α| or |ΔAUC|, coloured by knockout sign; filter activating or suppressing edges.', tikz: { rowMm: 7 }, component: NetAlpha },
  { id: 'net-control-dag', topic: 'network', title: 'Control DAG (protein → site → kinase)', requires: [KO, { table: 'control_dag', columns: ['source', 'target', 'source_kind', 'target_kind', 'weight', 'sign'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.control_dag', audit: ['A16', 'S9'] },
    description: 'For a chosen protein, its sites and the kinases whose knockout changes them most; solid activating, dashed inhibitory.', tikz: { rowMm: 8 }, component: NetDag },
  { id: 'net-degree', topic: 'network', title: 'Node degree', requires: [{ table: 'network_nodes', columns: ['node', 'kind', 'degree'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.network_nodes', audit: ['network_nodes'] },
    description: 'How many targets each kinase reaches and how many kinases each target has.', tikz: { aspect: 0.7 }, component: NetDegree },

  // ------------------------------------------------------------------ starts & identifiability
  { id: 'ms-rank', topic: 'starts', title: 'Objective by start', requires: [{ table: 'multistart', columns: ['start', 'objective', 'success', 'residual', 'accepted', 'selected'] }], minSchema: '1.0',
    source: { fn: 'kinopt.local.exporter.plotout.plot_multistart_summary_runtime_overlay', audit: ['C6', 'B7', 'B12'] },
    description: 'Final objective of every start by rank, coloured by status (accepted, converged but not accepted, not converged); the selected start ringed.', tikz: { aspect: 0.55 }, component: MsRank },
  { id: 'ms-convergence', topic: 'starts', title: 'Convergence per start', requires: [{ table: 'convergence', columns: ['start', 'rank', 'delta_from_best', 'constr_violation', 'runtime_s', 'param_l2_norm', 'success'] }], minSchema: '1.0',
    source: { fn: 'kinopt multistart summary', audit: ['B12'] },
    description: 'Gap to the best objective, constraint violation, run time and parameter norm of every start.', tikz: { aspect: 0.5, columns: 2 }, component: MsConvergence },
  { id: 'ms-spread', topic: 'starts', title: 'Spread of α and β over near-best starts', requires: [{ table: 'multistart_parameters', columns: ['start', 'parameter', 'protein', 'psite', 'kinase', 'component', 'value'] }, { table: 'multistart', columns: ['start', 'objective', 'accepted', 'selected'] }], minSchema: '1.0',
    source: { fn: null, audit: ['N4', 'B8'] },
    description: 'Range of every weight over the accepted starts within a tolerance of the best objective: which weights the data determine and which vary freely.', tikz: { rowMm: 4 }, component: MsSpread },
  { id: 'ms-dominance', topic: 'starts', title: 'Dominant kinase across starts', requires: [{ table: 'multistart_parameters', columns: ['start', 'parameter', 'protein', 'psite', 'kinase', 'component', 'value'] }, { table: 'multistart', columns: ['start', 'accepted', 'selected'] }, { table: 'kinase_series', columns: ['kinase', 'component', 'time', 'value'] }, ALPHA, BETA], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.target_dominance (recomputed per start)', audit: ['B9'] },
    description: 'Each site’s dominant kinase in every start, recomputed from that start’s weights; sites where the starts disagree first.', tikz: { rowMm: 5, options: { legend: 'top' } }, component: MsDominance },
  { id: 'ms-kkt', topic: 'starts', title: 'KKT and feasibility per start', requires: [{ table: 'multistart', columns: ['start', 'residual', 'kkt_stationarity', 'kkt_passed', 'selected'] }], minSchema: '1.0',
    source: { fn: 'kinopt.optimality (per start)', audit: ['B10'] },
    description: 'KKT stationarity and constraint residual of every start against KinOpt’s acceptance tolerances.', tikz: { rowMm: 4, columns: 1 }, component: MsKkt },

  // ------------------------------------------------------------------ diagnostics
  { id: 'diag-constraints', topic: 'diag', title: 'Constraint checks', requires: [{ table: 'constraint_checks', columns: ['check', 'label', 'residual', 'tolerance', 'passed'] }], minSchema: '1.0',
    source: { fn: 'kinopt.optimality.checks', audit: ['C20', 'N8', 'B11'] },
    description: 'Residual of every constraint of the selected start against its tolerance (log scale): |Σα − 1| per site, |Σβ − 1| per kinase, and α / β bound violations. Failed checks first.', tikz: { rowMm: 4, columns: 1 }, component: Constraints },
  { id: 'diag-kkt', topic: 'diag', title: 'KKT conditions', requires: [{ table: 'kkt_conditions', columns: ['condition', 'residual', 'tolerance', 'passed'] }], minSchema: '1.0',
    source: { fn: 'kinopt.optimality.kkt_diagnostics', audit: ['B11'] },
    description: 'Stationarity, primal and dual feasibility and complementary slackness of the selected start against their tolerances.', tikz: { rowMm: 5, columns: 1 }, component: Kkt },
  { id: 'diag-kkt-mult', topic: 'diag', title: 'Lagrange multipliers', requires: [{ table: 'kkt_multipliers', columns: ['kind', 'index', 'label', 'value'] }], minSchema: '1.0',
    source: { fn: 'kinopt.optimality.kkt_diagnostics', audit: ['B11'] },
    description: 'Multipliers of the sum-to-one constraints and of the active bounds, largest |value| first.', tikz: { rowMm: 4 }, component: KktMult },
  { id: 'diag-reconstruction', topic: 'diag', title: 'Reconstruction check', requires: [{ table: 'reconstruction', columns: ['protein', 'psite', 'max_abs_error', 'tolerance', 'reproduced'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.reconstruction', audit: ['B11'] },
    description: 'KinOpt’s check that each site’s estimate is reproduced from input1, α, β and the transform: max |error| against the tolerance.', tikz: { rowMm: 4, columns: 1 }, component: Reconstruction },
  { id: 'diag-negative', topic: 'diag', title: 'Negative predictions', requires: [{ table: 'prediction_check', columns: ['protein', 'psite', 'min_prediction', 'negative_points', 'negative'] }], minSchema: '1.0',
    source: { fn: 'kinopt bundle (prediction_check)', audit: ['B13'] },
    description: 'Smallest summed prediction per site; sites that go negative (not meaningful as a phosphorylation level) first.', tikz: { rowMm: 4 }, component: Negative },
  { id: 'diag-other', topic: 'diag', title: 'Other tables', requires: [], minSchema: '1.0',
    source: { fn: null, audit: ['newer 1.x tables'] },
    description: 'Tables of a newer bundle minor version that this viewer does not know, shown as raw data rather than dropped.', tikz: {}, component: OtherTables },
]
