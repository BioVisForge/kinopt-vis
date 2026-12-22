<script lang="ts">
  /** Do the starts agree on each site's dominant kinase? Recomputed per start with the KinOpt model engine (audit B9). */
  import { untrack } from 'svelte'
  import { Plot, Cell, Text } from '../../plot'
  import type { PanelProps } from '../types'
  import { NEAR_BEST, nearBestStarts, startParams, startRows } from '../../derive/starts'
  import { loadResim } from '../../resim/load'
  import { Model, targetStats } from '../../resim/engine'
  import { applyEdits } from '../../resim/scenario'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'
  import { okabeIto } from '../../ui/palette'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let onlyNear = $state(ps.get('onlyNear', true))
  $effect(() => ps.set('onlyNear', onlyNear))
  let result = $state.raw<{ cells: { site: string; start: string; kinase: string | null; share: number; selected: boolean }[]; agree: { site: string; agreement: number; n: number }[] } | null>(null)
  $effect(() => {
    const near = onlyNear
    Promise.all([loadResim(bundle), startRows(bundle), startParams(bundle)]).then(([r, s, p]) => {
      const starts = s.filter((x) => !near || x.selected || nearBestStarts(s).has(x.start))
      const cells: { site: string; start: string; kinase: string | null; share: number; selected: boolean }[] = []
      for (const st of starts) {
        const pp = p.filter((x) => x.start === st.start)
        const input = applyEdits(r.input, [{ op: 'start', alpha: pp.filter((x) => x.parameter === 'alpha').map((x) => ({ protein: x.protein!, psite: x.psite ?? '', kinase: x.kinase, value: x.value })), beta: pp.filter((x) => x.parameter === 'beta').map((x) => ({ kinase: x.kinase, component: x.component ?? '', value: x.value })) }])
        for (const t of targetStats(new Model(input), 'none'))
          cells.push({ site: bundle.names.site(t.protein, t.psite || null), start: `start ${st.start}${st.selected ? ' (selected)' : ''}`, kinase: t.dominant.overall.kinase && bundle.names.protein(t.dominant.overall.kinase), share: t.dominant.overall.share, selected: st.selected })
      }
      const sites = [...new Set(cells.map((c) => c.site))]
      const agree = sites.map((site) => {
        const cs = cells.filter((c) => c.site === site)
        const ref = cs.find((c) => c.selected)?.kinase
        return { site, agreement: cs.filter((c) => c.kinase === ref).length / cs.length, n: cs.length }
      })
      result = { cells, agree }
    })
  })
  const starts = $derived([...new Set((result?.cells ?? []).map((c) => c.start))])
  const sites = $derived([...(result?.agree ?? [])].sort((a, b) => a.agreement - b.agreement).map((a) => a.site))
  /**
   * Colour = dominant kinase (issue #16): each kinase is named once, in the legend, instead of in
   * every cell. The most frequent kinases get the Okabe–Ito colours; any further ones share "other"
   * (their names stay in the CSV and the tooltip-free data table). The share is printed only when
   * a cell is wide enough for it.
   */
  const MAX_KINASES = 7
  const kinases = $derived.by(() => {
    const n = new Map<string, number>()
    for (const c of result?.cells ?? []) if (c.kinase) n.set(c.kinase, (n.get(c.kinase) ?? 0) + 1)
    return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k)
  })
  const shown = $derived(kinases.length > MAX_KINASES ? kinases.slice(0, MAX_KINASES - 1) : kinases)
  const OTHER = 'other kinase'
  const NONE = 'no dominant kinase'
  const scheme = $derived(Object.fromEntries([...shown.map((k, i) => [k, okabeIto[i]]), ...(kinases.length > shown.length ? [[OTHER, '#999999']] : []), ...((result?.cells ?? []).some((c) => !c.kinase) ? [[NONE, '#ffffff']] : [])]))
  const cellsShown = $derived((result?.cells ?? []).map((c) => ({ ...c, group: !c.kinase ? NONE : shown.includes(c.kinase) ? c.kinase : OTHER })))
  /** share labels need about 28 px per start column (a panel is at least ~600 px wide) */
  const showShare = $derived(starts.length > 0 && starts.length <= 16)
  const ink = (hex: string) => {
    const v = parseInt(hex.slice(1), 16)
    const L = 0.2126 * ((v >> 16) & 255) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255)
    return L > 140 ? 'black' : 'white'
  }
  $effect(() => {
    report.rows = (result?.cells ?? []).map((c) => ({ site: c.site, start: c.start, dominant_kinase: c.kinase, share: Number.isFinite(c.share) ? c.share : null }))
    const disagree = (result?.agree ?? []).filter((a) => a.agreement < 1)
    report.notes = [
      `Overall dominant kinase of every site in every ${onlyNear ? 'near-best ' : ''}start, recomputed from each start’s α and β with KinOpt’s formula (the selected start reproduces target_dominance; parity-tested). Colour = the dominant kinase; a row of one colour means the starts agree. ${showShare ? 'The number in a cell is the kinase’s share. ' : ''}${onlyNear ? `Near-best: accepted, with an objective ≤ best + ${NEAR_BEST} × |best|. Sites where the starts disagree come first: their dominant kinase is not determined by the data.` : 'Sites where the starts disagree come first. This includes starts with a clearly worse fit, so a disagreement does not show that the data leave the kinase open.'} ${disagree.length} of ${result?.agree.length ?? 0} sites disagree.${kinases.length > shown.length ? ` ${kinases.length - shown.length} less frequent kinases are grouped as “other” (named in the CSV).` : ''}`,
    ]
  })
</script>

{#if !result}<Loading />{:else}
  <label><input type="checkbox" bind:checked={onlyNear} /> near-best starts only (and the selected one)</label>
  <Plot height={Math.min(900, 24 * sites.length + 110)} x={{ type: 'band', label: '', domain: starts }} y={{ type: 'band', label: '', domain: sites }} color={{ scheme, domain: Object.keys(scheme), legend: true, label: 'dominant kinase' }}>
    <Cell data={cellsShown} x="start" y="site" fill="group" stroke="#ffffff" inset={0.5} />
    {#if showShare}
      <Text data={cellsShown.filter((c) => Number.isFinite(c.share))} x="start" y="site" text={(d: any) => d.share.toFixed(2)} fill={(d: any) => ink(scheme[d.group] ?? '#ffffff')} fontSize={9} />
    {/if}
  </Plot>
{/if}
