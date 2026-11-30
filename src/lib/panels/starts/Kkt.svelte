<script lang="ts">
  /** Optimality per start: KKT stationarity and primal feasibility against their tolerances (audit B10). */
  import type { PanelProps } from '../types'
  import { startRows, type StartRow } from '../../derive/starts'
  import Tolerance from '../diag/Tolerance.svelte'
  import type { TolRow } from '../diag/tolerance'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let rows = $state.raw<StartRow[] | null>(null)
  $effect(() => {
    startRows(bundle).then((r) => (rows = r))
  })
  // KinOpt's acceptance tolerances: stationarity 1e-5 (relative), constraint residual 1e-10
  const tol = $derived.by<TolRow[]>(() =>
    (rows ?? []).flatMap((r) => {
      const label = `start ${r.start}${r.selected ? ' (selected)' : ''}`
      const out: TolRow[] = []
      if (r.kktStationarity !== null) out.push({ group: 'KKT stationarity (relative)', label, residual: r.kktStationarity, tolerance: 1e-5, passed: r.kktStationarity <= 1e-5 })
      if (r.residual !== null) out.push({ group: 'Primal feasibility (constraint residual)', label, residual: r.residual, tolerance: 1e-10, passed: r.residual <= 1e-10 })
      return out
    }),
  )
  $effect(() => {
    report.rows = (rows ?? []).map((r) => ({ start: r.start, kkt_stationarity: r.kktStationarity, kkt_passed: r.kktPassed, residual: r.residual, success: r.success, accepted: r.accepted, selected: r.selected }))
    report.notes = [
      'Per start: the relative KKT stationarity residual (pass ≤ 1e-5) and the largest constraint residual (pass ≤ 1e-10), as KinOpt accepts starts. Dual feasibility and complementary slackness are in the bundle only for the selected start (Diagnostics → KKT conditions); per-start values are requested in bibymaths/KinOpt#17.',
    ]
  })
</script>

{#if !rows}<Loading />{:else}<Tolerance rows={tol} />{/if}
