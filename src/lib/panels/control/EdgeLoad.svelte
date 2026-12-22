<script lang="ts">
  /** Edge load of the selected site: |AUC| of each kinase's contribution and its rank (edge_load). */
  import { Plot, BarX, Text } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import { siteKey, fmt } from '../common'
  import { CONDITIONAL_MARK } from '../../model/names'
  import { app } from '../../ui/state.svelte'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let t = $state.raw<Table | null>(null)
  $effect(() => {
    bundle.table('edge_load').then((x) => (t = x))
  })
  const rows = $derived.by(() => {
    if (!t) return []
    const P = str(t, 'protein'), S = str(t, 'psite'), K = str(t, 'kinase'), A = num(t, 'alpha'), L = num(t, 'edge_load_auc_abs'), R = num(t, 'rank_in_target')
    const out = []
    for (let i = 0; i < t.rows; i++) if (siteKey(P[i]!, S[i]) === app.ctx.site) out.push({ site: bundle.names.site(P[i]!, S[i]), kinase: bundle.names.protein(K[i]!), alpha: A[i], load: Number.isFinite(L[i]) ? L[i] : null, rank: R[i], lbl: `α ${fmt(A[i], 3)}${bundle.names.isConditional(P[i]!, S[i]) ? CONDITIONAL_MARK : ''}` })
    return out.sort((a, b) => a.rank - b.rank)
  })
  $effect(() => {
    report.rows = rows.map((r) => ({ site: r.site, kinase: r.kinase, alpha: r.alpha, edge_load_auc_abs: r.load, rank_in_target: r.rank }))
    report.notes = ['AUC (normalised time) of |α_ik a_k(t)| per kinase of the selected site, ranked; the decomposition shows the top-ranked contributions.']
  })
</script>

{#if !t}<Loading />{:else}
  <Plot height={Math.max(120, 26 * rows.length + 60)} grid x={{ label: 'Edge load |AUC|' }} y={{ type: 'band', label: '', domain: rows.map((r) => r.kinase) }}>
    <BarX data={rows.filter((r) => r.load !== null)} x="load" y="kinase" fill="#0072B2" />
    <Text data={rows.filter((r) => r.load !== null)} x="load" y="kinase" text="lbl" dx={5} textAnchor="start" fontSize={10} />
  </Plot>
{/if}
