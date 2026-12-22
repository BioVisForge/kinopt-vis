<script lang="ts">
  /** Which observations and kinase series exist, per series and time point (audit N1, B15). */
  import { Plot, Cell } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let obs = $state.raw<Table | null>(null)
  let ks = $state.raw<Table | null>(null)
  // both tables in one update: the grid's y domain and its cells must change together
  $effect(() => {
    Promise.all([bundle.table('observed'), bundle.hasTable('kinase_series') ? bundle.table('kinase_series') : null]).then(([o, k]) => {
      ks = k
      obs = o
    })
  })
  const cells = $derived.by(() => {
    const out: { series: string; id: string; group: string; t: string; time: number; status: string }[] = []
    if (obs) {
      const E = str(obs, 'entity'), S = str(obs, 'site'), T = num(obs, 'time'), V = obs.columns.value.valid!
      for (let i = 0; i < obs.rows; i++) out.push({ series: `site ${bundle.names.site(E[i]!, S[i])}`, id: `${E[i]} ${S[i] ?? '(protein)'}`, group: 'observed site', t: String(T[i]), time: T[i], status: V[i] ? 'present' : 'missing' })
    }
    if (ks) {
      const K = str(ks, 'kinase'), C = str(ks, 'component'), T = num(ks, 'time'), V = ks.columns.value.valid!
      for (let i = 0; i < ks.rows; i++) out.push({ series: `kinase ${bundle.names.protein(K[i]!)} ${C[i] ?? '(protein)'}`, id: `${K[i]} ${C[i] ?? '(protein)'}`, group: 'kinase series', t: String(T[i]), time: T[i], status: V[i] ? 'present' : 'missing' })
    }
    return out
  })
  const series = $derived([...new Set(cells.map((c) => c.series))])
  const times = $derived([...new Set(cells.map((c) => c.time))].sort((a, b) => a - b).map(String))
  $effect(() => {
    report.rows = cells.map((c) => ({ series: c.series, ...bundle.names.idColumn(c.id), source: c.group, time: c.time, status: c.status }))
    const miss = cells.filter((c) => c.status === 'missing').length
    report.notes = [`${series.length} series × ${times.length} time points: ${miss} missing value(s). Sites from observed; kinase series (the input of the activities) from resim/kinase_series${ks ? '' : ' (absent in this bundle)'}. A missing value is a gap, never 0.`]
  })
</script>

{#if !obs}<Loading />{:else}
  <Plot height={Math.min(900, 14 * series.length + 90)} x={{ type: 'band', label: 'Time (min)', domain: times }} y={{ type: 'band', label: '', domain: series }} color={{ scheme: { 'present': '#56B4E9', 'missing': '#D55E00' }, legend: true }}>
    <Cell data={cells} x="t" y="series" fill="status" inset={0.5} />
  </Plot>
{/if}
