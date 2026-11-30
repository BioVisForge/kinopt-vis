import { describe, expect, it } from 'vitest'
import { LoadedBundle } from '../../src/lib/model/bundle'
import { overviewFacts } from '../../src/lib/derive/overview'
import { zipSource } from './helpers'

describe('overview facts', () => {
  it('reads the tiles of the synthetic bundle', async () => {
    const b = await LoadedBundle.open(zipSource('synthetic'))
    const f = await overviewFacts(b)
    expect(f.starts).toBe(4)
    expect(f.sites).toBe(4)
    expect(f.kinases).toBe(3)
    expect(f.edges).toBe(7)
    expect(f.betas).toBe(6)
    expect(f.timePoints).toBe(14)
    expect(f.knockouts).toBe(7)
    expect(f.objective).not.toBeNull()
    expect(f.sse).toBeGreaterThan(0)
    expect(f.r2).not.toBeNull()
    expect(f.hasKkt).toBe(true)
    expect(f.constraints!.total).toBeGreaterThan(0)
    expect(f.kkt!.total).toBe(4)
    expect(f.negative!.total).toBe(4)
    expect(f.reconstruction).toEqual({ passed: 4, total: 4 })
    expect(f.selectedNotAccepted).toBe(false)
    expect(f.parameterOrderOk).toBe(true)
    expect(f.metrics.map((m) => m.metric)).toEqual(expect.arrayContaining(['SSE', 'R-squared', 'Prediction transform', 'Sites with a negative prediction']))
  })
})
