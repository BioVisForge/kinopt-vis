<script lang="ts">
  /** Spread of each α and β over the near-best accepted starts: which weights are determined (audit N4, B8). */
  import { untrack } from 'svelte'
  import { Plot, Dot, RuleY, CustomMark } from '../../plot'
  import type { PanelProps } from '../types'
  import { NEAR_BEST, nearBestStarts, startParams, startRows, type StartParam, type StartRow } from '../../derive/starts'
  import { fmt } from '../common'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let data = $state.raw<{ s: StartRow[]; p: StartParam[] } | null>(null)
  let rel = $state(ps.get('rel', NEAR_BEST))
  let top = $state(ps.get('top', 60))
  $effect(() => ps.set('rel', rel))
  $effect(() => ps.set('top', top))
  $effect(() => {
    Promise.all([startRows(bundle), startParams(bundle)]).then(([s, p]) => (data = { s, p }))
  })
  const near = $derived(nearBestStarts(data?.s ?? [], rel))
  const selStart = $derived((data?.s ?? []).find((r) => r.selected)?.start)
  const params = $derived.by(() => {
    const by = new Map<string, { label: string; id: string; conditional: boolean; parameter: string; values: number[]; selected: number | null }>()
    for (const r of data?.p ?? []) {
      const e = by.get(r.label) ?? by.set(r.label, { label: r.label, id: r.id, conditional: r.parameter === 'alpha' && bundle.names.isConditional(r.protein!, r.psite), parameter: r.parameter, values: [], selected: null }).get(r.label)!
      if (near.has(r.start) && Number.isFinite(r.value)) e.values.push(r.value)
      if (r.start === selStart) e.selected = r.value
    }
    return [...by.values()].map((e) => ({ ...e, min: Math.min(...e.values), max: Math.max(...e.values), spread: e.values.length ? Math.max(...e.values) - Math.min(...e.values) : NaN })).sort((a, b) => b.spread - a.spread)
  })
  const shown = $derived(params.slice(0, top))
  const points = $derived(shown.flatMap((p) => p.values.map((v) => ({ label: p.label, value: v }))))
  $effect(() => {
    report.rows = params.map((p) => ({ parameter: p.label, ...bundle.names.idColumn(p.id), ...(bundle.names.hasIds ? { conditional: p.conditional } : {}), starts: p.values.length, min: p.values.length ? p.min : null, max: p.values.length ? p.max : null, spread: Number.isFinite(p.spread) ? p.spread : null, selected_start_value: p.selected }))
    const free = params.filter((p) => p.spread > 1e-3).length
    report.notes = [
      `Near-best starts: accepted starts with objective ≤ best + ${rel} × |best| (${near.size} of ${data?.s.length ?? 0}). A wide range means the data do not determine that weight (other values fit as well); a point means it is determined. ${free} of ${params.length} weights vary by more than 1e-3. Ringed: the selected start.`,
      near.size < 2 ? 'Fewer than two near-best starts: no spread can be measured; raise the tolerance or run more starts.' : `Largest spread ${fmt(params[0]?.spread ?? NaN, 3)}.`,
    ]
  })
</script>

{#if !data}<Loading />{:else}
  <label>Near-best tolerance (relative) <select bind:value={rel}>{#each [1e-9, 1e-6, 1e-3, 1e-2, 0.1, 1] as v}<option value={v}>{v}</option>{/each}</select></label>
  <label>Weights shown <input type="number" min="5" max="1000" bind:value={top} style="width:5em" /></label>
  <Plot height={Math.max(160, 18 * shown.length + 60)} grid x={{ label: 'Value in the near-best starts (grey: range)' }} y={{ type: 'band', label: '', domain: shown.map((p) => p.label) }}>
    <RuleY data={shown.filter((p) => p.values.length)} y="label" x1="min" x2="max" stroke="#bbbbbb" strokeWidth={6} />
    <Dot data={points} x="value" y="label" r={3} fill="#0072B2" opacity={0.7} />
    <CustomMark glyph="ring" data={shown.filter((p) => p.selected !== null)} x="selected" y="label">
      {#snippet mark({ record }: any)}<circle cx={record.x} cy={record.y} r="6" fill="none" stroke="#D55E00" stroke-width="2" />{/snippet}
    </CustomMark>
  </Plot>
{/if}
