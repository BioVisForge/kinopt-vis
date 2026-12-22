<script lang="ts">
  /** Kinases per site (with those lacking data) and sites per kinase (audit B14). */
  import { Plot, RectY, BarX } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import { siteKey } from '../common'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let ew = $state.raw<Table | null>(null)
  let tf = $state.raw<Table | null>(null)
  $effect(() => {
    Promise.all([bundle.table('edge_weights'), bundle.hasTable('target_fragility') ? bundle.table('target_fragility') : null]).then(([e, f]) => {
      tf = f
      ew = e
    })
  })
  const perSite = $derived.by(() => {
    if (!ew) return []
    const P = str(ew, 'protein'), S = str(ew, 'psite'), m = new Map<string, { id: string; site: string; kinases: number; missing: number | null }>()
    for (let i = 0; i < ew.rows; i++) {
      const k = siteKey(P[i]!, S[i])
      const r = m.get(k) ?? m.set(k, { id: `${P[i]} ${S[i] ?? '(protein)'}`, site: bundle.names.site(P[i]!, S[i]), kinases: 0, missing: null }).get(k)!
      r.kinases++
    }
    if (tf) {
      const P2 = str(tf, 'protein'), S2 = str(tf, 'psite'), M = num(tf, 'n_missing_kinases')
      for (let i = 0; i < tf.rows; i++) {
        const r = m.get(siteKey(P2[i]!, S2[i]))
        if (r) r.missing = M[i]
      }
    }
    return [...m.values()]
  })
  const perKinase = $derived.by(() => {
    if (!ew) return []
    const m = new Map<string, number>()
    for (const k of str(ew, 'kinase')) m.set(k!, (m.get(k!) ?? 0) + 1)
    return [...m.entries()].map(([id, sites]) => ({ id, kinase: bundle.names.protein(id), sites })).sort((a, b) => b.sites - a.sites)
  })
  const hist = $derived.by(() => {
    const max = Math.max(1, ...perSite.map((r) => r.kinases))
    return Array.from({ length: max }, (_, i) => ({ n: i + 1, x1: i + 0.6, x2: i + 1.4, sites: perSite.filter((r) => r.kinases === i + 1).length, lacking: perSite.filter((r) => r.kinases === i + 1 && (r.missing ?? 0) > 0).length }))
  })
  $effect(() => {
    report.rows = [...perSite.map((r) => ({ kind: 'site', name: r.site, ...bundle.names.idColumn(r.id), kinases: r.kinases, kinases_without_data: r.missing, sites: null })), ...perKinase.map((r) => ({ kind: 'kinase', name: r.kinase, ...bundle.names.idColumn(r.id), kinases: null, kinases_without_data: null, sites: r.sites }))]
    const lacking = perSite.filter((r) => (r.missing ?? 0) > 0).length
    report.notes = [`${perSite.length} sites, ${perKinase.length} kinases, ${ew?.rows ?? 0} edges (edge_weights). ${tf ? `${lacking} site(s) have kinases without data (target_fragility.n_missing_kinases).` : 'target_fragility is absent: kinases without data are not counted.'}`]
  })
</script>

{#if !ew}<Loading />{:else}
  <div class="two">
    <Plot height={220} grid x={{ label: 'Kinases per site', ticks: hist.map((h) => h.n) }} y={{ label: 'Sites' }} color={{ scheme: { 'all sites': '#9ecae1', 'sites with kinases lacking data': '#D55E00' }, legend: true }}>
      <RectY data={hist} x1="x1" x2="x2" y1={0} y2="sites" fill="all sites" />
      <RectY data={hist} x1="x1" x2="x2" y1={0} y2="lacking" fill="sites with kinases lacking data" />
    </Plot>
    <Plot height={Math.max(160, 16 * Math.min(40, perKinase.length) + 50)} grid x={{ label: 'Sites per kinase' }} y={{ type: 'band', label: '', domain: perKinase.slice(0, 40).map((r) => r.kinase) }}>
      <BarX data={perKinase.slice(0, 40)} x="sites" y="kinase" fill="#0072B2" />
    </Plot>
  </div>
{/if}
<style>.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }</style>
