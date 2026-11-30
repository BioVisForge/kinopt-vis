/**
 * Panel registry. Each panel declares the tables/columns it needs, the minimum schema version and its source:
 * the KinOpt function that computes its data and the plotting-audit ids it covers (docs/design/PLOT_AUDIT.md).
 * Panels are enabled by what a bundle contains. (Structure from phoskintime-vis, see NOTICE.)
 */
import type { PanelDef } from './types'
import Constraints from './diag/Constraints.svelte'

export const PANELS: PanelDef[] = [
  // ------------------------------------------------------------------ diagnostics
  { id: 'diag-constraints', topic: 'diag', title: 'Constraint checks', requires: [{ table: 'constraint_checks', columns: ['check', 'label', 'residual', 'tolerance', 'passed'] }], minSchema: '1.0',
    source: { fn: 'kinopt.optimality.checks', audit: ['C20', 'N8', 'B11'] },
    description: 'Residual of every constraint of the selected start against its tolerance (log scale): |Σα − 1| per site, |Σβ − 1| per kinase, and α / β bound violations. Failed checks first.', component: Constraints },
]
