<script lang="ts">
  /** Observed vs reconstructed |AUC| per site with the band of the former figure (audit A6 / S6). */
  import { untrack } from 'svelte'
  import { Plot, Dot, Line, Text } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { bool, num, str } from '../../transforms/table'
  import { siteLabel, siteKey, fmt } from '../common'
  import { app } from '../../ui/state.svelte'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let t = $state.raw<Table | null>(null)
  let rule = $state(ps.get<'inside' | 'outside'>('rule', 'inside'))
  $effect(() => ps.set('rule', rule))
  $effect(() => {
    bundle.table('observed_vs_reconstructed').then((x) => (t = x))
  })
  const rows = $derived.by(() => {
    if (!t) return []
    const P = str(t, 'protein'), S = str(t, 'psite'), O = num(t, 'obs_auc_abs'), R = num(t, 'pred_auc_abs'), D = num(t, 'perp_dist'), IB = bool(t, 'in_band'), L = bool(t, 'labelled'), OFF = num(t, 'band_offset')
    return Array.from({ length: t.rows }, (_, i) => ({ site: siteLabel(P[i]!, S[i]), key: siteKey(P[i]!, S[i]), obs: O[i], pred: R[i], perp: D[i], inBand: IB[i], labelled: L[i] === true, offset: OFF[i] })).filter((r) => Number.isFinite(r.obs) && Number.isFinite(r.pred))
  })
  const offset = $derived(rows.find((r) => Number.isFinite(r.offset))?.offset ?? NaN)
  const lo = $derived(Math.min(0, ...rows.map((r) => Math.min(r.obs, r.pred))))
  const hi = $derived(Math.max(...rows.map((r) => Math.max(r.obs, r.pred)), 1e-9))
  const lines = $derived(Number.isFinite(offset) ? [-offset, 0, offset].flatMap((o) => [{ x: lo, y: lo + o, k: String(o) }, { x: hi, y: hi + o, k: String(o) }]) : [{ x: lo, y: lo, k: '0' }, { x: hi, y: hi, k: '0' }])
  // inside: the bundle's labelled flag (the app); outside: the 5 out-of-band sites farthest from the diagonal (the script)
  const labels = $derived(rule === 'inside' ? rows.filter((r) => r.labelled) : rows.filter((r) => r.inBand === false).sort((a, b) => b.perp - a.perp).slice(0, 5))
  $effect(() => {
    report.rows = rows.map((r) => ({ site: r.site, obs_auc_abs: r.obs, pred_auc_abs: r.pred, perp_dist: r.perp, in_band: r.inBand, labelled: r.labelled }))
    report.notes = [`|AUC| over normalised time of the observed and reconstructed series per site. Lines: y = x and y = x ± ${fmt(offset, 4)} (band_offset). Labels: ${rule === 'inside' ? 'the bundle’s labelled points (inside the band, as the former app)' : 'the 5 out-of-band sites farthest from the diagonal (as the former script)'}.`]
  })
</script>

{#if !t}<Loading />{:else}
  <label>Labels <select bind:value={rule}><option value="inside">inside the band (app)</option><option value="outside">outside the band (script)</option></select></label>
  <Plot zoom height={360} grid inset={6} aspectRatio={1} x={{ label: 'Observed |AUC|' }} y={{ label: 'Reconstructed |AUC|' }} color={{ scheme: { 'in band': '#0072B2', 'outside': '#E69F00', 'selected': '#D55E00' }, legend: true }}>
    <Line data={lines} x="x" y="y" z="k" stroke={(d: any) => (d.k === '0' ? '#555' : '#d62728')} strokeDasharray={(d: any) => (d.k === '0' ? 'none' : '5 3')} />
    <Dot data={rows} x="obs" y="pred" r={4} fill={(d: any) => (d.key === app.ctx.site ? 'selected' : d.inBand === false ? 'outside' : 'in band')} />
    <Text data={labels} x="obs" y="pred" text="site" dy={-9} fontSize={9} />
  </Plot>
{/if}
