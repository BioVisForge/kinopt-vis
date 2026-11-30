<script lang="ts">
  /** Strongest activating (largest ΔAUC) and suppressing (smallest) edges (A8, A9 / S8). */
  import { untrack } from 'svelte'
  import { Plot, BarX, RuleX } from '../../plot'
  import type { PanelProps } from '../types'
  import { koRows, SIGN_NOTE, type Ko } from './ko'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let rows = $state.raw<Ko[] | null>(null)
  let n = $state(ps.get('n', 20))
  $effect(() => ps.set('n', n))
  $effect(() => {
    koRows(bundle).then((r) => (rows = r))
  })
  const valid = $derived((rows ?? []).filter((r) => r.dAuc !== null).map((r) => ({ ...r, label: `${r.site} ← ${r.kinase}` })))
  // each side shows only edges of its sign (the former app took the n largest / smallest, which mixes signs when there are fewer than 2n edges)
  const act = $derived([...valid].filter((r) => r.dAuc! > 0).sort((a, b) => b.dAuc! - a.dAuc!).slice(0, n))
  const sup = $derived([...valid].filter((r) => r.dAuc! < 0).sort((a, b) => a.dAuc! - b.dAuc!).slice(0, n))
  $effect(() => {
    report.rows = [...act.map((r) => ({ direction: 'activating', site: r.site, kinase: r.kinase, delta_auc_abs: r.dAuc })), ...sup.map((r) => ({ direction: 'suppressing', site: r.site, kinase: r.kinase, delta_auc_abs: r.dAuc }))]
    report.notes = [`${SIGN_NOTE} Up to ${n} activating edges (largest ΔAUC > 0) and ${n} suppressing edges (smallest ΔAUC < 0); label “site ← kinase”. Unlike the former app, a side never shows an edge of the other sign.`]
  })
</script>

{#if !rows}<Loading />{:else}
  <label>Edges per side <input type="number" min="5" max="200" bind:value={n} style="width:5em" /></label>
  <div class="two">
    <Plot title="Strongest activating edges" height={Math.max(120, 20 * act.length + 60)} grid x={{ label: 'ΔAUC' }} y={{ type: 'band', label: '', domain: act.map((r) => r.label) }}>
      <BarX data={act} x="dAuc" y="label" fill="#009E73" />
      <RuleX data={[0]} stroke="var(--kov-ink)" />
    </Plot>
    <Plot title="Strongest suppressing edges" height={Math.max(120, 20 * sup.length + 60)} grid x={{ label: 'ΔAUC' }} y={{ type: 'band', label: '', domain: sup.map((r) => r.label) }}>
      <BarX data={sup} x="dAuc" y="label" fill="#D55E00" />
      <RuleX data={[0]} stroke="var(--kov-ink)" />
    </Plot>
  </div>
{/if}
<style>.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }</style>
