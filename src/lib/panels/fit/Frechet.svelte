<script lang="ts">
  /** Discrete Fréchet distance between observed and estimated per site (curve_similarity; former frechet_kinopt.csv). */
  import { Plot, BarX } from '../../plot'
  import type { PanelProps } from '../types'
  import type { Table } from '../../model/types'
  import { bool, num, str } from '../../transforms/table'
  import { siteLabel } from '../common'
  import Loading from '../Loading.svelte'

  let { bundle, report }: PanelProps = $props()
  let t = $state.raw<Table | null>(null)
  $effect(() => {
    bundle.table('curve_similarity').then((x) => (t = x))
  })
  /** KinOpt's bucket identifiers in words (the CSV keeps the identifiers). */
  const bucketName = (b: string | null) => (b ?? 'no value').replace(/_(\d+)pct$/, ' $1 %').replaceAll('_', ' ')
  const rows = $derived.by(() => {
    if (!t) return []
    const P = str(t, 'protein'), S = str(t, 'psite'), F = num(t, 'frechet'), B = str(t, 'frechet_bucket'), H = bool(t, 'has_nan'), R = num(t, 'frechet_rank')
    return Array.from({ length: t.rows }, (_, i) => ({ site: siteLabel(P[i]!, S[i]), frechet: Number.isFinite(F[i]) ? F[i] : null, bucket: bucketName(B[i]), bucketId: B[i] ?? 'no value', hasNan: H[i] === true, rank: Number.isFinite(R[i]) ? R[i] : null }))
  })
  const shown = $derived(rows.filter((r) => r.frechet !== null).sort((a, b) => b.frechet! - a.frechet!).slice(0, 60))
  const buckets = $derived([...new Set(rows.map((r) => r.bucket))])
  $effect(() => {
    report.rows = rows.map((r) => ({ site: r.site, frechet: r.frechet, frechet_rank: r.rank, frechet_bucket: r.bucketId, has_nan: r.hasNan }))
    const noVal = rows.filter((r) => r.frechet === null).length
    report.notes = [`Largest distance first (up to 60 sites), coloured by the bucket KinOpt assigns from the 50/90/99 % quantiles.${noVal ? ` ${noVal} site(s) have no distance.` : ''} ${rows.filter((r) => r.hasNan).length} site(s) had missing points (has_nan).`]
  })
</script>

{#if !t}<Loading />{:else}
  <Plot height={Math.max(140, 18 * shown.length + 50)} grid x={{ label: 'Fréchet distance (observed vs estimated)' }} y={{ type: 'band', label: '', domain: shown.map((r) => r.site) }} color={{ domain: buckets, legend: true }}>
    <BarX data={shown} x="frechet" y="site" fill="bucket" />
  </Plot>
{/if}
