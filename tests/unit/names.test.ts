import { describe, expect, it } from 'vitest'
import { loadNames, Names } from '../../src/lib/model/names'
import { LoadedBundle } from '../../src/lib/model/bundle'
import { contextOptions } from '../../src/lib/panels/common'
import { alphaRows } from '../../src/lib/panels/weights/load'
import { zipSource } from './helpers'

const names = () =>
  new Names({
    symbols: [['P1', 'ABC'], ['P2', 'ABC'], ['P3', 'DEF'], ['P4', null], ['P3', null]],
    sites: [['P1', 'S_1', 'P1-S-1-phospho'], ['P3', 'T_2', 'P3-T-2-phospho'], ['P3', null, 'P3']],
    conditional: ['P3:T_2'],
  })

describe('labels', () => {
  it('uses the symbol, the id without one, and both when two proteins share a symbol', () => {
    const n = names()
    expect([n.protein('P3'), n.protein('P4'), n.protein('P1'), n.protein('P2'), n.protein('PX')]).toEqual(['DEF', 'P4', 'ABC (P1)', 'ABC (P2)', 'PX'])
    expect(n.site('P1', 'S_1')).toBe('ABC (P1) S_1')
    expect(n.canonical('P3-T-2-phospho')).toBe('DEF T_2')
    expect(n.canonical('P3-S-99-phospho')).toBe('DEF S_99') // not fitted, protein known
    expect(n.canonical('PX-S-99-phospho')).toBe('PX-S-99-phospho')
    expect(n.canonical('unknown-id')).toBe('unknown-id')
  })
  it('a symbol that equals another protein’s id is not ambiguous', () => {
    const n = new Names({ symbols: [['P1', 'P9'], ['P9', null]] })
    expect(new Set([n.protein('P1'), n.protein('P9')]).size).toBe(2)
  })
  it('marks conditional sites only next to an α', () => {
    const n = names()
    expect(n.site('P3', 'T_2', true)).toBe('DEF T_2 †')
    expect(n.site('P3', 'T_2')).toBe('DEF T_2')
    expect(n.site('P1', 'S_1', true)).toBe('ABC (P1) S_1')
  })
  it('replaces whole ids in composed labels, nothing inside other words', () => {
    expect(names().text('sum alpha P3 T_2')).toBe('sum alpha DEF T_2')
    expect(names().text('P3|T_2 kin::P1 P33')).toBe('DEF|T_2 kin::ABC (P1) P33')
  })
  it('adds ids and the conditional flag to data rows, without the mark', () => {
    expect(names().withIds([{ site: 'DEF T_2 †', kinase: 'ABC (P2)', alpha: 0.5 }])).toEqual([
      { site: 'DEF T_2', kinase: 'ABC (P2)', alpha: 0.5, site_id: 'P3-T-2-phospho', kinase_id: 'P2', conditional: true },
    ])
  })
  it('leaves bundles without ids alone', () => {
    const n = new Names()
    const rows = [{ site: 'ABC S_1', alpha: 1 }]
    expect(n.withIds(rows)).toBe(rows)
    expect(n.site('ABC', 'S_1', true)).toBe('ABC S_1')
    expect(n.idColumn('x')).toEqual({})
  })
})

describe('names of a bundle', () => {
  it('1.0: the tables’ own names', async () => {
    const b = await LoadedBundle.open(zipSource('synthetic'))
    expect(b.names.hasIds).toBe(false)
    expect((await contextOptions(b)).kinases).toContainEqual({ id: 'ZK', label: 'ZK' })
  })
  it('unverified: a table that cannot be read costs only its own names', async () => {
    const good = await LoadedBundle.open(zipSource('1.1/limits'))
    const load = (verified: boolean) =>
      loadNames(new Proxy(good, { get: (t, k) => (k === 'verified' ? verified : Reflect.get(t, k, t)) }), (n) => (n === 'observed' ? Promise.reject(new Error('broken')) : good.table(n)))
    const n = await load(false)
    expect([n.hasIds, n.protein('Z9ZZK4'), n.isConditional('Z9ZZS3', 'T_30')]).toEqual([true, 'ZK', true])
    await expect(load(true)).rejects.toThrow('broken')
  })
  it('1.1: symbols on screen, ids in the options and joins', async () => {
    const b = await LoadedBundle.open(zipSource('1.1/limits'))
    const o = await contextOptions(b)
    expect(o.kinases.find((k) => k.label === 'ZK')?.id).toBe('Z9ZZK4')
    expect(o.sites.find((s) => s.label === 'SUB3 T_30')?.key).toBe('Z9ZZS3:T_30')
    expect(b.names.protein('Z9ZZK7')).toBe('QK') // has no data: only named by the manifest
    const a = await alphaRows(b)
    expect(a.filter((r) => r.site.includes('†')).map((r) => r.site)).toEqual(Array(3).fill('SUB3 T_30 †'))
  })
})
