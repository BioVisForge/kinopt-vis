<script lang="ts">
  /** Distributions of α and of β, each on its own scale: ECDF with every value marked (audit C11–C13). */
  import { Plot, Line, Dot, RuleX } from '../../plot'
  import type { PanelProps } from '../types'
  import { alphaRows, betaRows, type AlphaRow, type BetaRow } from './load'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let a = $state.raw<AlphaRow[] | null>(null)
  let b = $state.raw<BetaRow[] | null>(null)
  $effect(() => {
    Promise.all([alphaRows(bundle), betaRows(bundle)]).then(([x, y]) => {
      b = y
      a = x
    })
  })
  const ecdf = (v: number[]) => {
    const s = v.filter(Number.isFinite).sort((x, y) => x - y)
    return s.flatMap((x, i) => [{ x, p: i / s.length }, { x, p: (i + 1) / s.length }])
  }
  const av = $derived((a ?? []).map((r) => r.alpha))
  const bv = $derived((b ?? []).map((r) => r.beta))
  const bounds = $derived(b?.length ? [b[0].lower, b[0].upper] : [])
  $effect(() => {
    report.rows = [...(a ?? []).map((r) => ({ family: 'alpha', name: `${r.site} ← ${r.kinase}`, value: r.alpha, ...bundle.names.idColumn(`${r.protein} ${r.psite ?? '(protein)'} ${r.kinaseId}`), ...(bundle.names.hasIds ? { conditional: bundle.names.isConditional(r.protein, r.psite) } : {}) })), ...(b ?? []).map((r) => ({ family: 'beta', name: `${r.kinase} ${r.component}`, value: r.beta, ...bundle.names.idColumn(`${r.kinaseId} ${r.component}`), ...(bundle.names.hasIds ? { conditional: false } : {}) }))]
    report.notes = [`α lives in [0, 1] and β in [${bounds.join(', ')}], so each has its own axis (KinOpt’s fit analysis drew both on one). ECDF: share of values ≤ x; dots on the axis: every value.`]
  })
</script>

{#if !a}<Loading />{:else}
  <div class="two">
    <Plot height={220} grid x={{ label: 'α', domain: [0, 1] }} y={{ label: 'Share ≤ α', domain: [0, 1] }}>
      <Line data={ecdf(av)} x="x" y="p" stroke="#0072B2" strokeWidth={1.8} />
      <Dot data={av.filter(Number.isFinite).map((x) => ({ x }))} x="x" y={0} symbol="line" r={6} stroke="#0072B2" />
    </Plot>
    <Plot height={220} grid x={{ label: 'β' }} y={{ label: 'Share ≤ β', domain: [0, 1] }}>
      <RuleX data={bounds} stroke="#d62728" strokeDasharray="4 3" />
      <Line data={ecdf(bv)} x="x" y="p" stroke="#009E73" strokeWidth={1.8} />
      <Dot data={bv.filter(Number.isFinite).map((x) => ({ x }))} x="x" y={0} symbol="line" r={6} stroke="#009E73" />
    </Plot>
  </div>
{/if}
<style>.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }</style>
