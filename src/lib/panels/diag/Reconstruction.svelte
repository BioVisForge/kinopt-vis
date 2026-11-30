<script lang="ts">
  /** KinOpt's check that Estimated is reproduced from input1, α, β and the transform, per site (audit B11). */
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { bool, num, str } from '../../transforms/table'
  import { siteLabel } from '../common'
  import Loading from '../Loading.svelte'
  import Tolerance from './Tolerance.svelte'
  import type { TolRow } from './tolerance'

  let { bundle, report }: PanelProps = $props()
  let t = $state.raw<Table | null>(null)
  $effect(() => {
    bundle.table('reconstruction').then((x) => (t = x))
  })
  const rows = $derived.by<TolRow[]>(() => {
    if (!t) return []
    const P = str(t, 'protein'), S = str(t, 'psite'), E = num(t, 'max_abs_error'), T = num(t, 'tolerance'), R = bool(t, 'reproduced')
    return Array.from({ length: t.rows }, (_, i) => ({ group: 'max |reconstructed − estimated| per site', label: siteLabel(P[i]!, S[i]), residual: Number.isFinite(E[i]) ? E[i] : NaN, tolerance: T[i], passed: R[i] === true }))
  })
  $effect(() => {
    report.rows = rows.map((r) => ({ site: r.label, max_abs_error: Number.isFinite(r.residual) ? r.residual : null, tolerance: r.tolerance, reproduced: r.passed }))
    report.notes = [`${rows.filter((r) => r.passed).length} of ${rows.length} sites reproduced by KinOpt's own check. The viewer recomputes the same prediction from resim/ in the What-if section.`]
  })
</script>

{#if !t}<Loading />{:else}<Tolerance rows={rows.filter((r) => Number.isFinite(r.residual))} />{/if}
