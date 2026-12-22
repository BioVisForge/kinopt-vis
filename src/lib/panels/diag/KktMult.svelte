<script lang="ts">
  /** Lagrange multipliers: one per sum-to-one constraint, and the active lower / upper bounds (audit B11). */
  import { untrack } from 'svelte'
  import { Plot, BarX, RuleX } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let t = $state.raw<Table | null>(null)
  let top = $state(ps.get('top', 50))
  $effect(() => ps.set('top', top))
  $effect(() => {
    bundle.table('kkt_multipliers').then((x) => (t = x))
  })
  const rows = $derived.by(() => {
    if (!t) return []
    const K = str(t, 'kind'), I = num(t, 'index'), L = str(t, 'label'), V = num(t, 'value')
    return Array.from({ length: t.rows }, (_, i) => ({ kind: K[i]!, index: I[i], label: `${bundle.names.text(L[i]!)} (${K[i]})`, value: V[i] }))
  })
  const shown = $derived([...rows].sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, top))
  $effect(() => {
    report.rows = rows.map((r) => ({ kind: r.kind, index: r.index, label: r.label, value: r.value }))
    report.notes = [`Largest |multiplier| first (${shown.length} of ${rows.length}). Equality multipliers belong to Σα = 1 per site and Σβ = 1 per kinase; lower / upper to bounds active at the solution.`]
  })
</script>

{#if !t}<Loading />{:else}
  <label>Show <input type="number" min="5" max="1000" bind:value={top} style="width:5em" /> largest</label>
  <Plot height={Math.max(140, 16 * shown.length + 50)} grid x={{ label: 'Multiplier' }} y={{ type: 'band', label: '', domain: shown.map((r) => r.label) }} color={{ legend: true }}>
    <BarX data={shown} x="value" y="label" fill="kind" />
    <RuleX data={[0]} stroke="var(--kov-ink-2)" />
  </Plot>
{/if}
