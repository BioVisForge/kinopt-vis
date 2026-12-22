<script lang="ts">
  /** β-site detail of the selected kinase (the former app's drilldown table; audit A2 side table). */
  import { Plot, BarX, RuleX, Text } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { bool, num, str } from '../../transforms/table'
  import { currentKinase, fmt } from '../common'
  import { app } from '../../ui/state.svelte'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let t = $state.raw<Table | null>(null)
  $effect(() => {
    bundle.table('kinase_site_detail').then((x) => (t = x))
  })
  const all = $derived.by(() => {
    if (!t) return []
    const K = str(t, 'kinase'), P = str(t, 'psite'), B = num(t, 'beta'), AB = bool(t, 'beta_at_bound'), H = bool(t, 'has_timeseries'), A = num(t, 'site_auc_abs'), I = num(t, 'importance'), S = num(t, 'importance_share')
    return Array.from({ length: t.rows }, (_, i) => ({ kinase: K[i]!, component: P[i] ?? '(protein)', beta: Number.isFinite(B[i]) ? B[i] : null, atBound: AB[i], hasSeries: H[i] === true, siteAuc: Number.isFinite(A[i]) ? A[i] : null, importance: Number.isFinite(I[i]) ? I[i] : null, share: Number.isFinite(S[i]) ? S[i] : null }))
  })
  const kinases = $derived([...new Set(all.map((r) => r.kinase))])
  const k = $derived(currentKinase(kinases, app.ctx.kinase))
  const rows = $derived(all.filter((r) => r.kinase === k).map((r) => ({ ...r, status: !r.hasSeries ? 'no series' : r.atBound ? 'β at a bound' : 'β inside bounds', lbl: `β ${r.beta === null ? '—' : fmt(r.beta, 3)}` })))
  $effect(() => {
    report.rows = all.filter((r) => r.kinase === k).map((r) => ({ kinase: bundle.names.protein(r.kinase), component: r.component, beta: r.beta, beta_at_bound: r.atBound, has_timeseries: r.hasSeries, site_auc_abs: r.siteAuc, importance: r.importance, importance_share: r.share }))
    report.notes = [`Components of ${bundle.names.protein(k)}: the share of the activity’s |AUC| each contributes (importance_share), with its β. Choose the kinase in the context bar.`]
  })
</script>

{#if !t}<Loading />{:else}
  <Plot height={Math.max(120, 26 * rows.length + 60)} grid x={{ label: `Importance share of ${bundle.names.protein(k)}’s activity`, domain: [0, 1.1] }} y={{ type: 'band', label: '', domain: rows.map((r) => r.component) }} color={{ scheme: { 'β inside bounds': '#0072B2', 'β at a bound': '#D55E00', 'no series': '#999999' }, legend: true }}>
    <BarX data={rows.filter((r) => r.share !== null)} x="share" y="component" fill="status" />
    <RuleX data={[0]} stroke="var(--kov-ink-2)" />
    <Text data={rows} x={(r: any) => r.share ?? 0} y="component" text="lbl" dx={6} textAnchor="start" fontSize={10} />
  </Plot>
{/if}
