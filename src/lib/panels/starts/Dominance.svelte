<script lang="ts">
  /** Do the starts agree on each site's dominant kinase? Recomputed per start with the KinOpt model engine (audit B9). */
  import { untrack } from 'svelte'
  import { Plot, Cell, Text } from '../../plot'
  import type { PanelProps } from '../types'
  import { startParams, startRows } from '../../derive/starts'
  import { loadResim } from '../../resim/load'
  import { Model, targetStats } from '../../resim/engine'
  import { applyEdits } from '../../resim/scenario'
  import { siteLabel } from '../common'
  import { usePanelState } from '../../ui/panelState'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  const ps = usePanelState(untrack(() => bundle))
  let onlyAccepted = $state(ps.get('onlyAccepted', true))
  $effect(() => ps.set('onlyAccepted', onlyAccepted))
  let result = $state.raw<{ cells: { site: string; start: string; kinase: string | null; share: number; selected: boolean }[]; agree: { site: string; agreement: number; n: number }[] } | null>(null)
  $effect(() => {
    const acc = onlyAccepted
    Promise.all([loadResim(bundle), startRows(bundle), startParams(bundle)]).then(([r, s, p]) => {
      const starts = s.filter((x) => !acc || x.accepted || x.selected)
      const cells: { site: string; start: string; kinase: string | null; share: number; selected: boolean }[] = []
      for (const st of starts) {
        const pp = p.filter((x) => x.start === st.start)
        const input = applyEdits(r.input, [{ op: 'start', alpha: pp.filter((x) => x.parameter === 'alpha').map((x) => ({ protein: x.protein!, psite: x.psite ?? '', kinase: x.kinase, value: x.value })), beta: pp.filter((x) => x.parameter === 'beta').map((x) => ({ kinase: x.kinase, component: x.component ?? '', value: x.value })) }])
        for (const t of targetStats(new Model(input), 'none'))
          cells.push({ site: siteLabel(t.protein, t.psite || null), start: `start ${st.start}${st.selected ? ' (selected)' : ''}`, kinase: t.dominant.overall.kinase, share: t.dominant.overall.share, selected: st.selected })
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
  $effect(() => {
    report.rows = (result?.cells ?? []).map((c) => ({ site: c.site, start: c.start, dominant_kinase: c.kinase, share: Number.isFinite(c.share) ? c.share : null }))
    const disagree = (result?.agree ?? []).filter((a) => a.agreement < 1)
    report.notes = [
      `Overall dominant kinase of every site in every ${onlyAccepted ? 'accepted ' : ''}start, recomputed from each start’s α and β with KinOpt’s formula (the selected start reproduces target_dominance; parity-tested). Sites where the starts disagree come first: their dominant kinase is not determined by the data. ${disagree.length} of ${result?.agree.length ?? 0} sites disagree.`,
    ]
  })
</script>

{#if !result}<Loading />{:else}
  <label><input type="checkbox" bind:checked={onlyAccepted} /> accepted starts only (and the selected one)</label>
  <Plot height={Math.min(900, 24 * sites.length + 100)} x={{ type: 'band', label: '', domain: starts }} y={{ type: 'band', label: '', domain: sites }} color={{ scheme: 'viridis', domain: [0, 1], legend: true, label: 'dominant share' }}>
    <Cell data={result.cells} x="start" y="site" fill="share" inset={0.5} />
    <Text data={result.cells} x="start" y="site" text="kinase" fill={(d: any) => (d.share > 0.6 ? 'black' : 'white')} fontSize={10} />
  </Plot>
{/if}
