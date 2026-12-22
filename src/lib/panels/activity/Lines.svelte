<script lang="ts">
  /** Kinase activity a_k(t) = Σ_j β_kj X_kj(t) (kinase_activity; audit A11). */
  import { untrack } from 'svelte'
  import { Plot, Line, Dot, RuleY } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import { currentKinase, symlogTicks, SEL } from '../common'
  import { app } from '../../ui/state.svelte'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let t = $state.raw<Table | null>(null)
  let scale = $state(ps.get<'symlog' | 'linear'>('scale', 'symlog'))
  $effect(() => ps.set('scale', scale))
  $effect(() => {
    bundle.table('kinase_activity').then((x) => (t = x))
  })
  const rows = $derived.by(() => {
    if (!t) return []
    const K = str(t, 'kinase'), T = num(t, 'time'), A = num(t, 'activity')
    return Array.from({ length: t.rows }, (_, i) => ({ kinase: K[i]!, time: T[i], activity: Number.isFinite(A[i]) ? A[i] : null })).sort((a, b) => (a.kinase < b.kinase ? -1 : a.kinase > b.kinase ? 1 : a.time - b.time))
  })
  const kinases = $derived([...new Set(rows.map((r) => r.kinase))])
  const k = $derived(currentKinase(kinases, app.ctx.kinase))
  const tmax = $derived(Math.max(1, ...rows.map((r) => r.time)))
  const x = $derived(scale === 'symlog' ? { type: 'symlog', ticks: symlogTicks(tmax), label: 'Time (min), symlog' } : { label: 'Time (min)' })
  $effect(() => {
    report.rows = rows.map((r) => ({ ...r, kinase: bundle.names.protein(r.kinase) }))
    const none = kinases.filter((q) => rows.filter((r) => r.kinase === q).every((r) => r.activity === null))
    report.notes = [`a_k(t) = Σ_j β_kj X_kj(t) over the kinase’s protein row and sites (input1 as fitted). Selected kinase ${bundle.names.protein(k)} in colour, the others grey.${none.length ? ` No activity (no usable series): ${none.map((q) => bundle.names.protein(q)).join(', ')}.` : ''}`]
  })
</script>

{#if !t}<Loading />{:else}
  <label>Time axis <select bind:value={scale}><option value="symlog">symlog</option><option value="linear">linear</option></select></label>
  <Plot zoom height={280} grid {x} y={{ label: 'Activity a_k(t)' }}>
    <RuleY data={[0]} stroke="var(--kov-ink-2)" />
    <Line data={rows.filter((r) => r.kinase !== k && r.activity !== null)} x="time" y="activity" z="kinase" stroke={SEL.muted} strokeWidth={1} />
    <Line data={rows.filter((r) => r.kinase === k && r.activity !== null)} x="time" y="activity" stroke={SEL.selected} strokeWidth={2.2} />
    <Dot data={rows.filter((r) => r.kinase === k && r.activity !== null)} x="time" y="activity" fill={SEL.selected} r={3} />
  </Plot>
{/if}
