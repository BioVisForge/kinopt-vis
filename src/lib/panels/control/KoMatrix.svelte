<script lang="ts">
  /** Kinase × target knockout heatmap (A10): the bundle's ΔAUC grid, or Δpeak recomputed with KinOpt's rules. */
  import { untrack } from 'svelte'
  import { Plot, Cell } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { bool, num, str } from '../../transforms/table'
  import { koRows, SIGN_NOTE } from './ko'
  import { knockoutMatrix, type MatrixCell } from '../../resim/matrix'
  import { download } from '../../export/figure'
  import { toCsv } from '../../transforms/table'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  import { downloadHeader } from '../../derive/notes'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let metric = $state(ps.get<'delta_auc_abs' | 'delta_peak_abs'>('metric', 'delta_auc_abs'))
  $effect(() => ps.set('metric', metric))
  let cells = $state.raw<MatrixCell[] | null>(null)
  $effect(() => {
    const m = metric
    if (m === 'delta_auc_abs')
      bundle.table('knockout_matrix').then((t: Table) => {
        const K = str(t, 'kinase'), P = str(t, 'protein'), S = str(t, 'psite'), KO = num(t, 'kinase_order'), TO = num(t, 'target_order'), E = num(t, 'effect'), SE = bool(t, 'selected')
        cells = Array.from({ length: t.rows }, (_, i) => ({ kinase: K[i]!, protein: P[i]!, psite: S[i] ?? '', kinase_order: KO[i], target_order: TO[i], effect: Number.isFinite(E[i]) ? E[i] : null, selected: SE[i] === true }))
      })
    else koRows(bundle).then((r) => (cells = knockoutMatrix(r.map((x) => ({ protein: x.protein, psite: x.psite, kinase: x.kinaseId, effect: x.dPeak ?? NaN })))))
  })
  const kinases = $derived([...new Map((cells ?? []).map((c) => [c.kinase_order, bundle.names.protein(c.kinase)])).entries()].sort((a, b) => a[0] - b[0]).map((x) => x[1]))
  const targets = $derived([...new Map((cells ?? []).map((c) => [c.target_order, bundle.names.site(c.protein, c.psite || null)])).entries()].sort((a, b) => a[0] - b[0]).map((x) => x[1]))
  const data = $derived((cells ?? []).filter((c) => c.effect !== null).map((c) => ({ ...c, kinase: bundle.names.protein(c.kinase), target: bundle.names.site(c.protein, c.psite || null) })))
  const lim = $derived(Math.max(1e-12, ...data.map((c) => Math.abs(c.effect!))))
  function downloadSelected() {
    download(`knockout-matrix-${metric}.csv`, new Blob([downloadHeader(bundle) + toCsv(bundle.names.withIds((cells ?? []).filter((c) => c.selected).map((c) => ({ kinase: bundle.names.protein(c.kinase), protein: bundle.names.protein(c.protein), psite: c.psite, metric, effect: c.effect }))))], { type: 'text/csv' }))
  }
  $effect(() => {
    report.rows = (cells ?? []).map((c) => ({ kinase: bundle.names.protein(c.kinase), protein: bundle.names.protein(c.protein), psite: c.psite, kinase_order: c.kinase_order, target_order: c.target_order, metric, effect: c.effect, selected: c.selected }))
    report.notes = [`${SIGN_NOTE} ${metric === 'delta_auc_abs' ? 'The bundle’s grid (knockout_matrix).' : 'Δpeak grid recomputed from knockouts with KinOpt’s knockout_matrix rules (the bundle holds only ΔAUC; the port is tested against the bundle’s ΔAUC grid).'} Top 80 positive and 80 negative effects, up to 60 kinases × 120 targets; empty cell: no edge (the former app drew 0).`]
  })
</script>

{#if !cells}<Loading />{:else}
  <label>Effect <select bind:value={metric}><option value="delta_auc_abs">ΔAUC (bundle)</option><option value="delta_peak_abs">Δpeak (recomputed)</option></select></label>
  <button data-export-skip onclick={downloadSelected}>Download the selected cells (CSV)</button>
  <Plot height={Math.min(900, 20 * kinases.length + 120)} x={{ type: 'band', label: 'Target', domain: targets, tickRotate: targets.length > 8 ? -45 : 0 }} y={{ type: 'band', label: 'Kinase', domain: kinases }} marginBottom={targets.length > 8 ? 90 : 40} color={{ type: 'diverging', scheme: 'rdbu', domain: [-lim, lim], pivot: 0, legend: true, label: metric === 'delta_auc_abs' ? 'ΔAUC' : 'Δpeak' }}>
    <Cell data={data} x="target" y="kinase" fill="effect" inset={0.5} />
  </Plot>
{/if}
