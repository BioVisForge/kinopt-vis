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
import Constraints from './diag/Constraints.svelte'
import Kkt from './diag/Kkt.svelte'
import KktMult from './diag/KktMult.svelte'
import Reconstruction from './diag/Reconstruction.svelte'
import Negative from './diag/Negative.svelte'
import OtherTables from './diag/OtherTables.svelte'

const OBS: Requirement = { table: 'observed', columns: ['entity', 'site', 'time', 'value'] }
const EST: Requirement = { table: 'estimated', columns: ['entity', 'site', 'time', 'value'] }
const FIT = [OBS, EST]

export const PANELS: PanelDef[] = [
  // ------------------------------------------------------------------ inputs & coverage
  { id: 'in-degree', topic: 'inputs', title: 'Kinases per site, sites per kinase', requires: [{ table: 'edge_weights', columns: ['protein', 'psite', 'kinase'] }], minSchema: '1.0',
    source: { fn: null, audit: ['B14'] },
    description: 'How many kinases each site has (and how many of them lack data), and how many sites each kinase reaches.', component: Degree },
  { id: 'in-availability', topic: 'inputs', title: 'Data availability', requires: [OBS], minSchema: '1.0',
    source: { fn: null, audit: ['N1', 'B15'] },
    description: 'Which observed site values and kinase input series exist at each time point; missing values are marked, never filled.', component: Availability },
  { id: 'in-range', topic: 'inputs', title: 'Observed range per site', requires: [OBS], minSchema: '1.0',
    source: { fn: 'kinopt.optimality.checks.plot_observed_range', audit: ['C21'] },
    description: 'Minimum to maximum of each site’s observed values with the mean, sorted by the mean.', component: Range },

  // ------------------------------------------------------------------ fit quality
  { id: 'fit-site', topic: 'fit', title: 'Observed vs estimated per site', requires: FIT, minSchema: '1.0',
    source: { fn: 'kinopt.local.exporter.plotout.plot_fits_for_gene', audit: ['C1', 'B1'] },
    description: 'Observed (dashed, squares) and estimated (solid) series of the selected site, or of every site of its protein, with the residuals underneath.', component: Site },
  { id: 'fit-gof', topic: 'fit', title: 'Goodness of fit', requires: FIT, minSchema: '1.0',
    source: { fn: 'kinopt.fitanalysis.helpers.postfit.goodnessoffit', audit: ['C7', 'N5'] },
    description: 'Every observed point against its estimate, with y = x and ±1.96 / ±2.576 × std(observed) bands; brush to list points.', component: Gof },
  { id: 'fit-resid-diag', topic: 'fit', title: 'Residual diagnostics', requires: FIT, minSchema: '1.0',
    source: { fn: 'kinopt.local.exporter.plotout (residual plots)', audit: ['C2', 'C3', 'C4', 'C5', 'N6', 'N7', 'B2'] },
    description: 'Histogram with KDE, normal Q-Q, autocorrelation and cumulative residuals, for all sites or the selected one.', component: ResidDiag },
  { id: 'fit-resid-time', topic: 'fit', title: 'Residuals by time point', requires: FIT, minSchema: '1.0',
    source: { fn: 'kinopt.fitanalysis.helpers.postfit (variance_residuals, error_trends)', audit: ['C16', 'C17', 'B2'] },
    description: 'Bias, variance and mean |residual| across sites at each time point.', component: ResidTime },
  { id: 'fit-resid-site', topic: 'fit', title: 'Residuals by site', requires: FIT, minSchema: '1.0',
    source: { fn: 'kinopt.fitanalysis.helpers.postfit (residual_profiles)', audit: ['C18', 'B2'] },
    description: 'Signed residual sum or RMSE per site, sorted.', component: ResidSite },
  { id: 'fit-heatmap', topic: 'fit', title: 'Site × time heatmap', requires: FIT, minSchema: '1.0',
    source: { fn: 'kinopt.fitanalysis.helpers.postfit (time_residuals)', audit: ['C15', 'B2'] },
    description: 'Residual (diverging, centred at 0), observed or estimated value for every site and time point; missing values are empty cells.', component: FitHeatmap },
  { id: 'fit-site-metrics', topic: 'fit', title: 'R² and RMSE per site', requires: FIT, minSchema: '1.0',
    source: { fn: null, audit: ['B3'] },
    description: 'Which sites are fitted well or badly: per-site R² (1 − SS_res/SS_tot about the site mean) and RMSE, worst first.', component: SiteMetrics },
  { id: 'fit-obs-vs-rec', topic: 'fit', title: 'Observed vs reconstructed magnitude', requires: [{ table: 'observed_vs_reconstructed', columns: ['protein', 'psite', 'obs_auc_abs', 'pred_auc_abs', 'perp_dist', 'in_band', 'labelled', 'band_offset'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.observed_vs_reconstructed', audit: ['A6', 'S6'] },
    description: 'Observed against reconstructed |AUC| per site, with y = x ± band offset; labels inside the band (app) or outside (script).', component: ObsVsRec },
  { id: 'fit-frechet', topic: 'fit', title: 'Curve similarity (Fréchet)', requires: [{ table: 'curve_similarity', columns: ['protein', 'psite', 'frechet', 'frechet_bucket', 'has_nan'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.curve_similarity', audit: ['curve_similarity'] },
    description: 'Discrete Fréchet distance between each site’s observed and estimated curve, largest first, by quantile bucket.', component: Frechet },

  // ------------------------------------------------------------------ diagnostics
  { id: 'diag-constraints', topic: 'diag', title: 'Constraint checks', requires: [{ table: 'constraint_checks', columns: ['check', 'label', 'residual', 'tolerance', 'passed'] }], minSchema: '1.0',
    source: { fn: 'kinopt.optimality.checks', audit: ['C20', 'N8', 'B11'] },
    description: 'Residual of every constraint of the selected start against its tolerance (log scale): |Σα − 1| per site, |Σβ − 1| per kinase, and α / β bound violations. Failed checks first.', component: Constraints },
  { id: 'diag-kkt', topic: 'diag', title: 'KKT conditions', requires: [{ table: 'kkt_conditions', columns: ['condition', 'residual', 'tolerance', 'passed'] }], minSchema: '1.0',
    source: { fn: 'kinopt.optimality.kkt_diagnostics', audit: ['B11'] },
    description: 'Stationarity, primal and dual feasibility and complementary slackness of the selected start against their tolerances.', component: Kkt },
  { id: 'diag-kkt-mult', topic: 'diag', title: 'Lagrange multipliers', requires: [{ table: 'kkt_multipliers', columns: ['kind', 'index', 'label', 'value'] }], minSchema: '1.0',
    source: { fn: 'kinopt.optimality.kkt_diagnostics', audit: ['B11'] },
    description: 'Multipliers of the sum-to-one constraints and of the active bounds, largest |value| first.', component: KktMult },
  { id: 'diag-reconstruction', topic: 'diag', title: 'Reconstruction check', requires: [{ table: 'reconstruction', columns: ['protein', 'psite', 'max_abs_error', 'tolerance', 'reproduced'] }], minSchema: '1.0',
    source: { fn: 'kinopt.analysis.reconstruction', audit: ['B11'] },
    description: 'KinOpt’s check that each site’s estimate is reproduced from input1, α, β and the transform: max |error| against the tolerance.', component: Reconstruction },
  { id: 'diag-negative', topic: 'diag', title: 'Negative predictions', requires: [{ table: 'prediction_check', columns: ['protein', 'psite', 'min_prediction', 'negative_points', 'negative'] }], minSchema: '1.0',
    source: { fn: 'kinopt bundle (prediction_check)', audit: ['B13'] },
    description: 'Smallest summed prediction per site; sites that go negative (not meaningful as a phosphorylation level) first.', component: Negative },
  { id: 'diag-other', topic: 'diag', title: 'Other tables', requires: [], minSchema: '1.0',
    source: { fn: null, audit: ['newer 1.x tables'] },
    description: 'Tables of a newer bundle minor version that this viewer does not know, shown as raw data rather than dropped.', component: OtherTables },
]
