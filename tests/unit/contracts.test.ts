import { describe, expect, it } from 'vitest'
import { unzipSync } from 'fflate'
import { readFileSync } from 'node:fs'
import { applyContract, ContractError } from '../../src/lib/contracts/index'
import { contractTables, coreTables, tableSpec, parquetDtype } from '../../src/lib/contracts/tables'
import { FIX } from './helpers'

const manifest = (name = 'synthetic') => {
  const files = unzipSync(new Uint8Array(readFileSync(`${FIX}/${name}.kinopt.zip`)))
  const k = Object.keys(files).find((n) => /^[^/]+\/manifest\.json$/.test(n))!
  return JSON.parse(new TextDecoder().decode(files[k]))
}

describe('contract and adapter', () => {
  it('adapts a valid 1.0 manifest into the internal model', () => {
    const r = applyContract(manifest())
    expect(r.contract).toBe('1.0')
    expect(r.provisional).toBe(false)
    expect(r.notices).toEqual([])
    expect(r.meta.workflows).toEqual(['local'])
    expect(r.meta.bundleId).toMatch(/^kopt-[0-9a-f]{16}$/)
    expect(r.meta.seeds.starts).toHaveLength(4)
    expect(r.meta.selectedStart).not.toBeNull()
    expect(r.meta.inputs.map((i) => i.name)).toEqual(['input1', 'input2'])
    expect(r.meta.files.find((f) => f.path === 'resim/kinase_series.parquet')?.table).toBe('kinase_series')
  })
  it('adapts a 1.1 manifest, and gives a 1.0 manifest the loss version 1', () => {
    const r = applyContract(manifest('1.1/limits'))
    expect(r.contract).toBe('1.1')
    expect(r.meta.loss).toMatchObject({ type: 'weighted', version: 2, declared: true })
    expect(r.meta.kinaseData?.without.map((k) => k.gene)).toEqual(['QK'])
    expect(r.meta.network?.edgesLeftOut).toContainEqual({ reason: 'kinase_without_data', count: 1 })
    const old = applyContract(manifest()).meta
    expect(old.loss).toMatchObject({ type: 'weighted', version: 1, declared: false })
    expect([old.licences, old.kinaseData, old.network, old.unresolved]).toEqual([null, null, null, []])
  })
  it('1.1 adds to 1.0 and removes nothing', () => {
    const names = (v: string) => contractTables(v).flatMap((t) => t.columns.map((c) => `${t.name}.${c.name}`))
    const now = new Set(names('1.1'))
    expect(names('1.0').filter((n) => !now.has(n))).toEqual([])
  })
  it('accepts a newer minor with a notice and validates its structure', () => {
    const m = manifest('1.1/example')
    m.bundle_schema = '1.7'
    expect(applyContract(m).contract).toBe('1.1')
    expect(applyContract(m).notices.join(' ')).toMatch(/newer than this viewer knows/)
    delete m.producer
    expect(() => applyContract(m)).toThrow(ContractError)
  })
  it('rejects invalid manifests with details', () => {
    const m = manifest()
    delete m.producer
    m.files[0].sha256 = 'nothex'
    try {
      applyContract(m)
      expect.fail('should throw')
    } catch (e) {
      expect((e as ContractError).kind).toBe('invalid-manifest')
      expect((e as ContractError).details.join('\n')).toMatch(/producer/)
      expect((e as ContractError).details.join('\n')).toMatch(/files\/0\/sha256/)
    }
  })
  it('rejects a missing, numeric or malformed bundle_schema', () => {
    expect(() => applyContract({})).toThrow(/bundle_schema/)
    expect(() => applyContract({ bundle_schema: 1.0 })).toThrow(/must be a string/)
    expect(() => applyContract({ bundle_schema: 'one' })).toThrow(/bundle_schema/)
    expect(() => applyContract([])).toThrow(/not a JSON object/)
  })
  it('knows the 29 tables, 6 core, and resim/kinase_series', () => {
    expect(contractTables('1.0').filter((t) => t.kind === 'tables')).toHaveLength(29)
    expect(coreTables('1.0').sort()).toEqual(['edge_weights', 'estimated', 'metrics', 'multistart', 'observed', 'regulator_weights'])
    expect(tableSpec('1.0', 'kinase_series')?.kind).toBe('resim')
    expect(tableSpec('1.0', 'prediction_check')?.columns.map((c) => c.name)).toContain('negative')
  })
  it('maps Parquet types to contract dtypes', () => {
    expect(parquetDtype({ type: 'DOUBLE' })).toBe('float64')
    expect(parquetDtype({ type: 'INT64' })).toBe('int64')
    expect(parquetDtype({ type: 'BOOLEAN' })).toBe('bool')
    expect(parquetDtype({ type: 'BYTE_ARRAY', logical_type: { type: 'STRING' } })).toBe('string')
    expect(parquetDtype({ type: 'BYTE_ARRAY' })).toBeNull()
    expect(parquetDtype({ type: 'INT32' })).toBeNull()
  })
})
