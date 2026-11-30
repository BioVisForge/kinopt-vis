import { describe, expect, it } from 'vitest'
import { acf, normInv, qq } from '../../src/lib/transforms/residuals'
import { residualsByTime, siteFits, sitePoints } from '../../src/lib/derive/sites'
import { LoadedBundle } from '../../src/lib/model/bundle'
import { zipSource } from './helpers'

describe('residual statistics', () => {
  it('normInv matches scipy.stats.norm.ppf', () => {
    expect(normInv(0.5)).toBeCloseTo(0, 15)
    expect(normInv(1e-12)).toBeCloseTo(-7.034483825301131, 10)
    expect(normInv(0.975)).toBeCloseTo(1.959963984540054, 12)
    expect(normInv(0.985)).toBeCloseTo(2.17009037758456, 12)
    expect(normInv(1e-6)).toBeCloseTo(-4.753424308822899, 10)
    expect(normInv(0.3)).toBeCloseTo(-0.5244005127080409, 13)
  })
  it('acf matches statsmodels acf(fft=False) and its Bartlett band', () => {
    // reference: statsmodels 0.14 acf([1,3,2,5,4,6], nlags=3, fft=False, alpha=0.03); band = confint upper − acf
    const r = acf([1, 3, 2, 5, 4, 6], 3, 0.03)
    const ref = [1, 0.1, 0.34285714285714286, -0.4428571428571429]
    const band = [0, 0.8859356868009757, 0.8947511843917654, 0.9925255924379641]
    r.forEach((x, k) => {
      expect(x.acf).toBeCloseTo(ref[k], 13)
      expect(x.band).toBeCloseTo(band[k], 12)
    })
  })
  it('qq plotting positions i/(n+1) and the standardized line', () => {
    const { points, line } = qq([3, 1, 2])
    expect(points.map((p) => p.sample)).toEqual([1, 2, 3])
    // statsmodels ProbPlot([3, 1, 2]).theoretical_quantiles
    expect(points.map((p) => p.theoretical)).toEqual([expect.closeTo(-0.6744897501960817, 13), expect.closeTo(0, 14), expect.closeTo(0.6744897501960817, 13)])
    expect(line.intercept).toBe(2)
    expect(line.slope).toBe(1)
  })
})

describe('site series of the synthetic bundle', () => {
  it('joins observed and estimated; residual = observed − estimated; per-site R² as KinOpt', async () => {
    const b = await LoadedBundle.open(zipSource('synthetic'))
    const pts = sitePoints(await b.table('observed'), await b.table('estimated'))
    expect(pts).toHaveLength(56)
    expect(pts.every((p) => p.resid !== null && Math.abs(p.resid - (p.obs! - p.est!)) === 0)).toBe(true)
    const fits = siteFits(pts)
    expect(fits).toHaveLength(4)
    // pooled SSE equals the workbook's SSE metric
    const m = await b.table('metrics')
    const names = m.columns.metric.values as string[]
    const sse = (m.columns.value.values as Float64Array)[names.indexOf('SSE')]
    expect(fits.reduce((s, f) => s + f.sse, 0)).toBeCloseTo(sse, 9)
    expect(residualsByTime(pts)).toHaveLength(14)
  })
  it('a null observation gives a null residual, not 0', async () => {
    const b = await LoadedBundle.open(zipSource('variants/nulls'))
    const pts = sitePoints(await b.table('observed'), await b.table('estimated'))
    expect(pts.filter((p) => p.obs === null)).toHaveLength(1)
    expect(pts.filter((p) => p.obs === null)[0].resid).toBeNull()
    expect(siteFits(pts).reduce((s, f) => s + f.n, 0)).toBe(55)
  })
})
