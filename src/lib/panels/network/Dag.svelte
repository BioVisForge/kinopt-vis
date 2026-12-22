<script lang="ts">
  /** Control DAG protein → site → kinase from the knockouts (A16 / S9), for any root protein (decision 7). */
  import { Plot, Line, Dot, Text } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { num, str } from '../../transforms/table'
  import { controlDag, type DagEdge } from '../../resim/engine'
  import { layered, widthClass } from '../../derive/graph'
  import { app } from '../../ui/state.svelte'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let tabs = $state.raw<{ ko: Table; dag: Table } | null>(null)
  $effect(() => {
    Promise.all([bundle.table('knockouts'), bundle.table('control_dag')]).then(([ko, dag]) => (tabs = { ko, dag }))
  })
  const ko = $derived.by(() => {
    if (!tabs) return []
    const t = tabs.ko
    const P = str(t, 'protein'), S = str(t, 'psite'), K = str(t, 'kinase'), D = num(t, 'delta_auc_abs')
    return Array.from({ length: t.rows }, (_, i) => ({ protein: P[i]!, psite: S[i], kinase: K[i]!, delta_auc_abs: D[i] }))
  })
  // the bundle's root: the single source whose source_kind is "protein" (KinOpt 0.11 writes EGFR, later versions the setting control_protein; empty without one)
  const bundledRoot = $derived.by(() => {
    if (!tabs) return null
    const S = str(tabs.dag, 'source'), K = str(tabs.dag, 'source_kind')
    return S.find((_, i) => K[i] === 'protein') ?? null
  })
  const proteins = $derived([...new Set(ko.filter((r) => Number.isFinite(r.delta_auc_abs) && Math.abs(r.delta_auc_abs) > 1e-10).map((r) => r.protein))].sort())
  const root = $derived(app.ctx.protein && proteins.includes(app.ctx.protein) ? app.ctx.protein : (bundledRoot ?? proteins[0] ?? ''))
  const fromBundle = $derived(root === bundledRoot)
  const edges = $derived.by<DagEdge[]>(() => {
    if (!tabs || !root) return []
    if (fromBundle) {
      const t = tabs.dag
      const S = str(t, 'source'), T = str(t, 'target'), SK = str(t, 'source_kind'), TK = str(t, 'target_kind'), PS = str(t, 'psite'), K = str(t, 'kinase'), W = num(t, 'weight'), SG = num(t, 'sign'), D = num(t, 'delta_auc_abs')
      return Array.from({ length: t.rows }, (_, i) => ({ source: S[i]!, target: T[i]!, source_kind: SK[i] as 'protein', target_kind: TK[i] as 'psite', psite: PS[i] ?? '', kinase: K[i], weight: W[i], sign: SG[i], delta_auc_abs: Number.isFinite(D[i]) ? D[i] : null }))
    }
    return controlDag(ko, root)
  })
  const placed = $derived.by(() => {
    const sites = edges.filter((e) => e.source_kind === 'protein').map((e) => e.target)
    return layered(root, sites, edges.filter((e) => e.target_kind === 'kinase').map((e) => ({ site: e.source, kinase: e.target })))
  })
  const pos = $derived(new Map(placed.map((p) => [p.id, p])))
  const maxW = $derived(Math.max(1e-12, ...edges.filter((e) => e.target_kind === 'kinase').map((e) => e.weight)))
  const segs = $derived(edges.flatMap((e, i) => {
    const a = pos.get(e.source), b = pos.get(e.target)
    if (!a || !b) return []
    const cls = e.target_kind === 'psite' ? 'protein → site' : e.sign > 0 ? 'activating' : 'inhibitory'
    const w = e.target_kind === 'psite' ? 1 : widthClass(e.weight, maxW)
    return [{ id: i, x: a.x, y: a.y, cls, w }, { id: i, x: b.x, y: b.y, cls, w }]
  }))
  const nodes = $derived(placed.map((p) => ({ ...p, kind: p.x === 0 ? 'protein' : p.x === 1 ? 'site' : 'kinase', label: bundle.names.text(p.id.replace(/^site::|^kin::/, '')) })))
  $effect(() => {
    report.rows = edges.map((e) => ({ source: bundle.names.text(e.source), target: bundle.names.text(e.target), source_kind: e.source_kind, target_kind: e.target_kind, psite: e.psite, kinase: e.kinase && bundle.names.protein(e.kinase), ...bundle.names.idColumn(`${e.source} ${e.target}`), weight: e.weight, sign: e.sign, delta_auc_abs: e.delta_auc_abs }))
    report.notes = [
      `Root ${root ? bundle.names.protein(root) : '—'}: ${fromBundle ? 'the bundle’s control_dag table' : `recomputed in the browser from knockouts with KinOpt’s control_dag rules (top 17 kinases per site, |ΔAUC| > 1e-10; parity-tested)`}. ${bundledRoot === null ? (bundle.names.hasIds ? 'The bundle’s control_dag is empty: the run set no protein for it (control_protein), or that protein has no knockout effects.' : 'The bundle’s control_dag is empty: KinOpt builds it for EGFR, which this run has no knockout effects for.') : ''} Solid green: activating (ΔAUC > 0); dashed red: inhibitory; width ∝ |ΔAUC|.`,
    ]
  })
</script>

{#if !tabs}<Loading />{:else}
  <label>Root protein <select value={root} onchange={(e) => app.setCtx('protein', e.currentTarget.value)} data-testid="dag-root">{#each proteins as p}<option value={p}>{bundle.names.protein(p)}</option>{/each}</select></label>
  {#if !edges.length}<p class="none">No knockout effects for {root ? bundle.names.protein(root) : 'any protein'}: nothing to draw.</p>{:else}
    <Plot height={Math.max(220, 34 * Math.max(...[1, 2].map((x) => nodes.filter((n) => n.x === x).length)) + 60)} inset={30} marginLeft={70} marginRight={90} x={{ axis: false, domain: [0, 2] }} y={{ axis: false, domain: [1, 0] }} color={{ scheme: { activating: '#009E73', inhibitory: '#D55E00', 'protein → site': '#999999', protein: '#1f2a44', site: '#56B4E9', kinase: '#E69F00' }, legend: true }}>
      {#each [1, 2.5, 4.5, 7] as w (w)}
        <Line data={segs.filter((s) => s.w === w && s.cls !== 'inhibitory')} x="x" y="y" z="id" stroke="cls" strokeWidth={w} />
        <Line data={segs.filter((s) => s.w === w && s.cls === 'inhibitory')} x="x" y="y" z="id" stroke="cls" strokeWidth={w} strokeDasharray="6 4" />
      {/each}
      <Dot data={nodes} x="x" y="y" r={7} fill="kind" symbol={(d: any) => (d.kind === 'protein' ? 'diamond' : d.kind === 'site' ? 'circle' : 'square')} stroke="white" />
      <Text data={nodes.filter((n) => n.kind === 'protein')} x="x" y="y" text="label" dx={-12} textAnchor="end" fontSize={11} />
      <Text data={nodes.filter((n) => n.kind === 'site')} x="x" y="y" text="label" dy={-13} fontSize={11} />
      <Text data={nodes.filter((n) => n.kind === 'kinase')} x="x" y="y" text="label" dx={12} textAnchor="start" fontSize={11} />
    </Plot>
  {/if}
{/if}
<style>.none { color: var(--kov-ink-2); font-size: var(--kov-text-sm); }</style>
