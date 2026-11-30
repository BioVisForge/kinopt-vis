<script lang="ts">
  /** Objective by rank across starts, coloured by status (audit C6, B7, B12). */
  import { untrack } from 'svelte'
  import { Plot, Line, Dot, Text, CustomMark } from '../../plot'
  import type { PanelProps } from '../types'
  import { startRows, type StartRow } from '../../derive/starts'
  import { fmt, fineTick } from '../common'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let rows = $state.raw<StartRow[] | null>(null)
  let logy = $state(ps.get('logy', false))
  $effect(() => ps.set('logy', logy))
  $effect(() => {
    startRows(bundle).then((r) => (rows = r))
  })
  const ranked = $derived((rows ?? []).filter((r) => r.objective !== null).sort((a, b) => a.objective! - b.objective!).map((r, i) => ({ ...r, rank: i + 1, gap: r.objective! - (rows ?? []).reduce((m, x) => Math.min(m, x.objective ?? Infinity), Infinity) })))
  const sel = $derived(ranked.filter((r) => r.selected))
  $effect(() => {
    report.rows = ranked.map((r) => ({ rank: r.rank, start: r.start, seed: r.seed, objective: r.objective, gap_to_best: r.gap, success: r.success, residual: r.residual, kkt_stationarity: r.kktStationarity, kkt_passed: r.kktPassed, accepted: r.accepted, selected: r.selected }))
    const s = sel[0]
    report.notes = [
      `${ranked.length} starts sorted by objective; accepted = converged, constraint residual ≤ 1e-10 and KKT passed. Ringed: the selected start (written to the workbook)${s ? `, start ${s.start} at rank ${s.rank}` : ''}.${s && !s.accepted ? ' The selected start is NOT accepted: no start was, so KinOpt kept the best feasible one.' : ''} A flat run of near-equal objectives means the optimum is reproducible; the spread of the weights is in “Spread of α and β”.`,
      `Best objective ${fmt(ranked[0]?.objective ?? NaN, 6)}; largest gap ${fmt(ranked.at(-1)?.gap ?? NaN, 3)}.`,
    ]
  })
</script>

{#if !rows}<Loading />{:else}
  <label><input type="checkbox" bind:checked={logy} /> log scale (objective − best + 1e-12)</label>
  <Plot zoom height={260} grid inset={10} x={{ label: 'Rank' }} y={logy ? { type: 'log', label: 'Objective − best (+1e-12)' } : { label: 'Final objective', tickFormat: fineTick(ranked.map((r) => r.objective!)) }} color={{ scheme: { accepted: '#009E73', 'converged, not accepted': '#E69F00', 'not converged': '#D55E00' }, legend: true }}>
    <Line data={ranked} x="rank" y={logy ? (d: any) => d.gap + 1e-12 : 'objective'} stroke="#bbbbbb" />
    <Dot data={ranked} x="rank" y={logy ? (d: any) => d.gap + 1e-12 : 'objective'} fill="status" r={5} />
    <CustomMark glyph="ring" data={sel} x="rank" y={logy ? (d: any) => d.gap + 1e-12 : 'objective'}>
      {#snippet mark({ record }: any)}<circle cx={record.x} cy={record.y} r="10" fill="none" stroke="var(--kov-ink)" stroke-width="2" />{/snippet}
    </CustomMark>
    <Text data={sel} x="rank" y={logy ? (d: any) => d.gap + 1e-12 : 'objective'} text={() => 'selected'} dy={-16} fontSize={10} />
  </Plot>
{/if}
