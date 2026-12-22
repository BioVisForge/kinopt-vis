<script lang="ts">
  /** Kinase → target network (network_edges, network_nodes): the former gravis graphs (A13–A15) and the Sankey (C19). */
  import { untrack } from 'svelte'
  import { Plot, Line, Dot, Text } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { bool, num, str } from '../../transforms/table'
  import { bipartite, widthClass } from '../../derive/graph'
  import { app } from '../../ui/state.svelte'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let tabs = $state.raw<{ e: Table; n: Table } | null>(null)
  let sign = $state(ps.get<'all' | 'activating' | 'suppressing'>('sign', 'all'))
  let mode = $state(ps.get<'alpha' | 'ko'>('mode', 'alpha'))
  let minAlpha = $state(ps.get('minAlpha', 0))
  $effect(() => ps.set('sign', sign))
  $effect(() => ps.set('mode', mode))
  $effect(() => ps.set('minAlpha', minAlpha))
  $effect(() => {
    Promise.all([bundle.table('network_edges'), bundle.table('network_nodes')]).then(([e, n]) => (tabs = { e, n }))
  })
  const edges = $derived.by(() => {
    if (!tabs) return []
    const { e } = tabs
    const K = str(e, 'kinase'), T = str(e, 'target'), A = num(e, 'alpha'), D = num(e, 'delta_auc_abs'), S = num(e, 'sign'), W = num(e, 'weight')
    return Array.from({ length: e.rows }, (_, i) => ({ kinase: K[i]!, target: T[i]!, alpha: A[i], delta: D[i], sign: S[i], weight: mode === 'alpha' ? Math.abs(A[i]) : Math.abs(D[i]), w0: W[i] }))
      .filter((x) => (sign === 'all' || (sign === 'activating' ? x.sign > 0 : x.sign < 0)) && !(Math.abs(x.alpha) < minAlpha))
  })
  const nodeInfo = $derived.by(() => {
    const m = new Map<string, { kind: string; degree: number; dominant: boolean | null }>()
    if (!tabs) return m
    const { n } = tabs
    const N = str(n, 'node'), K = str(n, 'kind'), D = num(n, 'degree'), DOM = bool(n, 'is_dominant')
    for (let i = 0; i < n.rows; i++) m.set(N[i]!, { kind: K[i]!, degree: D[i], dominant: DOM[i] })
    return m
  })
  /** "P04637" or "P04637|S_15" (network_nodes.node) as a label */
  const label = (id: string, mark = false) => {
    const [p, s] = id.split('|')
    return s ? bundle.names.site(p, s, mark) : bundle.names.protein(id)
  }
  const layout = $derived(bipartite(edges.map((x) => ({ from: x.kinase, to: x.target }))))
  const pos = $derived(new Map([...layout.left, ...layout.right].map((p) => [p.id, p])))
  const maxW = $derived(Math.max(1e-12, ...edges.map((x) => (Number.isFinite(x.weight) ? x.weight : 0))))
  const segs = $derived(
    edges.flatMap((x, i) => {
      const a = pos.get(x.kinase), b = pos.get(x.target)
      if (!a || !b) return []
      const cls = x.sign > 0 ? 'activating' : x.sign < 0 ? 'suppressing' : 'no sign'
      const w = widthClass(x.weight, maxW)
      return [{ id: i, x: a.x, y: a.y, cls, w }, { id: i, x: b.x, y: b.y, cls, w }]
    }),
  )
  const nodes = $derived(
    [...layout.left, ...layout.right].map((p) => {
      const info = nodeInfo.get(p.id)
      const isK = p.x === 0
      return { ...p, kind: isK ? 'kinase' : 'target', r: 4 + 2 * Math.log1p(info?.degree ?? 0), fill: isK ? (info?.dominant ? 'dominant kinase' : 'kinase') : 'target', sel: isK ? p.id === app.ctx.kinase : false, label: label(p.id, true) }
    }),
  )
  const isConditional = (target: string) => {
    const [p, s] = target.split('|')
    return bundle.names.isConditional(p, s ?? null)
  }
  const COL = { activating: '#009E73', suppressing: '#D55E00', 'no sign': '#999999' }
  $effect(() => {
    report.rows = edges.map((x) => ({ kinase: bundle.names.protein(x.kinase), target: bundle.names.hasIds ? label(x.target) : x.target, ...bundle.names.idColumn(`${x.kinase} ${x.target}`), alpha: x.alpha, ...(bundle.names.hasIds ? { conditional: isConditional(x.target) } : {}), delta_auc_abs: Number.isFinite(x.delta) ? x.delta : null, sign: Number.isFinite(x.sign) ? x.sign : null }))
    report.notes = [`Kinases (left) → targets (right). Width 1 + 6·w/max(w) in four classes, w = ${mode === 'alpha' ? '|α|' : '|ΔAUC|'}; colour: knockout sign (green activating, red suppressing, grey none). Kinase nodes filled dark are the dominant kinase of some target (network_nodes.is_dominant); node size grows with the degree. Layout: two columns ordered by barycentres.`]
  })
</script>

{#if !tabs}<Loading />{:else}
  <label>Edges <select bind:value={sign}><option value="all">all</option><option value="activating">activating (ΔAUC &gt; 0)</option><option value="suppressing">suppressing (ΔAUC &lt; 0)</option></select></label>
  <label>Width <select bind:value={mode}><option value="alpha">|α|</option><option value="ko">|ΔAUC|</option></select></label>
  <label>Min |α| <input type="number" min="0" max="1" step="0.05" bind:value={minAlpha} style="width:5em" /></label>
  <Plot height={Math.max(260, 30 * Math.max(layout.left.length, layout.right.length) + 60)} inset={30} marginLeft={60} marginRight={110} x={{ axis: false, domain: [0, 1] }} y={{ axis: false, domain: [1, 0] }} color={{ scheme: { activating: COL.activating, suppressing: COL.suppressing, 'no sign': COL['no sign'], 'dominant kinase': '#1f2a44', kinase: '#56B4E9', target: '#E69F00' }, legend: true }}>
    {#each [1, 2.5, 4.5, 7] as w (w)}
      <Line data={segs.filter((s) => s.w === w)} x="x" y="y" z="id" stroke="cls" strokeWidth={w} opacity={0.75} />
    {/each}
    <Dot data={nodes} x="x" y="y" r={(d: any) => d.r} fill="fill" stroke={(d: any) => (d.sel ? '#D55E00' : 'white')} strokeWidth={(d: any) => (d.sel ? 3 : 1)} />
    <Text data={nodes.filter((n) => n.kind === 'kinase')} x="x" y="y" text="label" dx={-12} textAnchor="end" fontSize={11} />
    <Text data={nodes.filter((n) => n.kind === 'target')} x="x" y="y" text="label" dx={12} textAnchor="start" fontSize={11} />
  </Plot>
{/if}
