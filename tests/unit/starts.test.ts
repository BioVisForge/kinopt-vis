import { describe, expect, it } from 'vitest'
import { LoadedBundle } from '../../src/lib/model/bundle'
import { checkParameterOrder, startParams, startRows } from '../../src/lib/derive/starts'
import { zipSource } from './helpers'

describe('multistart', () => {
  it('statuses, one selected start, and the parameter order matches parameter_order_sha256', async () => {
    for (const fx of ['synthetic', 'synthetic-clip']) {
      const b = await LoadedBundle.open(zipSource(fx))
      const s = await startRows(b)
      expect(s).toHaveLength(4)
      expect(s.filter((r) => r.selected)).toHaveLength(1)
      expect(s.find((r) => r.selected)!.start).toBe(b.meta.selectedStart)
      expect(s.every((r) => r.kktStationarity !== null)).toBe(true)
      const p = await startParams(b)
      expect(p).toHaveLength(4 * 13)
      const order = await checkParameterOrder(b)
      expect(order.actual).toBe(order.expected)
    }
  })
})
