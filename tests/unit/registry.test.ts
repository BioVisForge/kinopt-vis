import { describe, expect, it } from 'vitest'
import { availability } from '../../src/lib/panels/availability'
import { PANELS } from '../../src/lib/panels/registry'
import { LoadedBundle } from '../../src/lib/model/bundle'
import { contractTables } from '../../src/lib/contracts/tables'
import type { PanelDef } from '../../src/lib/panels/types'
import { zipSource } from './helpers'

const def = (over: Partial<PanelDef>): PanelDef =>
  ({ id: 'x', title: 'x', topic: 'diag', requires: [], minSchema: '1.0', source: { fn: null, audit: [] }, description: '', component: null as never, ...over }) as PanelDef

describe('panel availability is driven by bundle contents', () => {
  it('enables when tables and columns exist, otherwise quotes the manifest reason', async () => {
    const b = await LoadedBundle.open(zipSource('variants/noncore-missing-listed'))
    expect(availability(def({ requires: [{ table: 'knockouts', columns: ['delta_auc_abs'] }] }), b).ok).toBe(true)
    const na = availability(def({ requires: [{ table: 'control_dag' }] }), b)
    expect(na.ok).toBe(false)
    expect(na.reason).toMatch(/^Manifest: “removed for a kinopt-vis test”/)
    expect(availability(def({ requires: [{ table: 'knockouts', columns: ['nope'] }] }), b).reason).toMatch(/lacks column\(s\): nope/)
    expect(availability(def({ arrays: ['nope'] }), b).reason).toMatch(/Array “nope” is not in this bundle/)
    expect(availability(def({ minSchema: '1.1' }), b).reason).toMatch(/Needs bundle schema 1.1/)
  })
})

describe('registry', () => {
  it('ids are unique; every required table and column is in the contract; every panel names its audit source', () => {
    const ids = PANELS.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    const tables = new Map(contractTables('1.0').map((t) => [t.name, new Set(t.columns.map((c) => c.name))]))
    for (const p of PANELS) {
      for (const r of p.requires) {
        expect(tables.has(r.table), `${p.id}: ${r.table}`).toBe(true)
        for (const c of r.columns ?? []) expect(tables.get(r.table)!.has(c), `${p.id}: ${r.table}.${c}`).toBe(true)
      }
      expect(p.source.audit.length, p.id).toBeGreaterThan(0)
    }
  })
  it('every panel of the synthetic bundle is available', async () => {
    const b = await LoadedBundle.open(zipSource('synthetic'))
    for (const p of PANELS) expect(availability(p, b), p.id).toEqual({ ok: true, reason: null })
  })
})
