import { describe, expect, it } from 'vitest'
import { bipartite, layered, widthClass } from '../../src/lib/derive/graph'

describe('network layouts', () => {
  const edges = [{ from: 'ZK', to: 'SUB1|S_10' }, { from: 'AK', to: 'SUB1|S_10' }, { from: 'MK', to: 'SUB2|S_20' }, { from: 'AK', to: 'SUB3|T_30' }, { from: 'MK', to: 'SUB3|T_30' }, { from: 'ZK', to: 'SUB3|T_30' }, { from: 'MK', to: 'ZK|S_1' }]
  it('bipartite: deterministic, every node once, y in [0, 1]', () => {
    const a = bipartite(edges), b = bipartite([...edges].reverse())
    expect(a).toEqual(b)
    expect(a.left.map((n) => n.id).sort()).toEqual(['AK', 'MK', 'ZK'])
    expect(a.right).toHaveLength(4)
    for (const n of [...a.left, ...a.right]) {
      expect(n.y).toBeGreaterThanOrEqual(0)
      expect(n.y).toBeLessThanOrEqual(1)
    }
  })
  it('layered: sites in residue order, kinases by barycentre', () => {
    const p = layered('EGFR', ['Y1173', 'Y1068', 'S695'], [{ site: 'Y1068', kinase: 'SRC' }, { site: 'Y1173', kinase: 'ABL1' }])
    expect(p.filter((n) => n.x === 1).map((n) => n.id)).toEqual(['S695', 'Y1068', 'Y1173'])
    expect(p.filter((n) => n.x === 2).map((n) => n.id)).toEqual(['SRC', 'ABL1'])
  })
  it('width classes follow 1 + 6·w/max', () => {
    expect(widthClass(0, 1)).toBe(1)
    expect(widthClass(1, 1)).toBe(7)
    expect(widthClass(0.25, 1)).toBe(2.5)
  })
})
