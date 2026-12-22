<script lang="ts">
  /** The input series X_kj(t) of the selected kinase (resim/kinase_series), with their β (audit N1). */
  import { untrack } from 'svelte'
  import { Plot, Line, Dot } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import { currentKinase, symlogTicks, fmt } from '../common'
  import { app } from '../../ui/state.svelte'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let ks = $state.raw<Table | null>(null)
  let rw = $state.raw<Table | null>(null)
  let scale = $state(ps.get<'symlog' | 'linear'>('scale', 'symlog'))
  $effect(() => ps.set('scale', scale))
  $effect(() => {
    Promise.all([bundle.table('kinase_series'), bundle.table('regulator_weights')]).then(([a, b]) => {
      rw = b
      ks = a
    })
  })
  const kinases = $derived(ks ? [...new Set(str(ks, 'kinase').filter((x): x is string => !!x))] : [])
  const k = $derived(currentKinase(kinases, app.ctx.kinase))
  const betas = $derived.by(() => {
    const m = new Map<string, number>()
    if (rw) {
      const K = str(rw, 'kinase'), C = str(rw, 'component'), B = num(rw, 'beta')
      for (let i = 0; i < rw.rows; i++) if (K[i] === k) m.set(C[i] ?? '(protein)', B[i])
    }
    return m
  })
  const rows = $derived.by(() => {
    if (!ks) return []
    const K = str(ks, 'kinase'), C = str(ks, 'component'), T = num(ks, 'time'), V = num(ks, 'value')
    const out: { component: string; label: string; time: number; value: number }[] = []
    for (let i = 0; i < ks.rows; i++) {
      if (K[i] !== k || !Number.isFinite(V[i])) continue
      const c = C[i] ?? '(protein)'
      out.push({ component: c, label: `${c} (β = ${betas.has(c) ? fmt(betas.get(c)!, 3) : 'none'})`, time: T[i], value: V[i] })
    }
    // one run per component: SveltePlot's Line splits a line wherever consecutive rows change group
    return out.sort((a, b) => (a.component < b.component ? -1 : a.component > b.component ? 1 : a.time - b.time))
  })
  const tmax = $derived(Math.max(1, ...rows.map((r) => r.time)))
  const x = $derived(scale === 'symlog' ? { type: 'symlog', ticks: symlogTicks(tmax), label: 'Time (min), symlog' } : { label: 'Time (min)' })
  $effect(() => {
    report.rows = rows.map((r) => ({ kinase: bundle.names.protein(k), component: r.component, beta: betas.get(r.component) ?? null, time: r.time, value: r.value }))
    report.notes = [`Input series X_kj(t) of ${bundle.names.protein(k)} (input1 as the run scaled it): its protein row and its sites; the activity is Σ_j β_kj X_kj(t).`]
  })
</script>

{#if !ks}<Loading />{:else}
  <label>Time axis <select bind:value={scale}><option value="symlog">symlog</option><option value="linear">linear</option></select></label>
  <Plot height={240} grid {x} y={{ label: `X(t) of ${bundle.names.protein(k)}` }} color={{ legend: true }}>
    <Line data={rows} x="time" y="value" z="label" stroke="label" />
    <Dot data={rows} x="time" y="value" fill="label" r={2.5} />
  </Plot>
{/if}
