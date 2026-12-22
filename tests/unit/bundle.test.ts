import { describe, expect, it } from 'vitest'
import { BundleRefused, LoadedBundle } from '../../src/lib/model/bundle'
import { ContractError } from '../../src/lib/contracts/index'
import { coreTables, contractTables } from '../../src/lib/contracts/tables'
import { num, str, rows } from '../../src/lib/transforms/table'
import { folderSource, zipSource } from './helpers'

const refusal = async (name: string) => {
  try {
    await LoadedBundle.open(zipSource(name))
  } catch (e) {
    return e as Error
  }
  throw new Error(`${name} opened but should have been refused`)
}

describe('loading the synthetic KinOpt bundle', () => {
  it('opens zip and folder forms identically, verified, every contract table present', async () => {
    const z = await LoadedBundle.open(zipSource('synthetic'))
    const f = await LoadedBundle.open(folderSource('synthetic'))
    const nested = await LoadedBundle.open(folderSource('synthetic', 'download/extra/'))
    for (const b of [z, f, nested]) {
      expect(b.verifyState).toBe('verified')
      expect(b.problems).toEqual([])
      expect(b.warnings).toEqual([])
      expect(b.meta.bundleId).toBe(z.meta.bundleId)
    }
    expect(z.checks.length).toBe(z.meta.files.length)
    expect(z.checks.every((c) => c.ok)).toBe(true)
    for (const t of contractTables(z.contract)) expect(z.hasTable(t.name), t.name).toBe(true)
    expect(contractTables(z.contract).filter((t) => t.kind === 'tables')).toHaveLength(29)
    expect(z.meta.kinoptVersion).toBe('0.11.0')
    expect(z.meta.modelVariant).toBe('none')
    expect(z.unknownTables()).toEqual([])
  })
  it('the clip run records its transform', async () => {
    const b = await LoadedBundle.open(zipSource('synthetic-clip'))
    expect(b.meta.modelVariant).toBe('clip')
    expect(b.meta.config.prediction_transform).toBe('clip')
  })
  it('decodes tables with the contract dtypes; null stays null (component of a protein row)', async () => {
    const b = await LoadedBundle.open(zipSource('synthetic'))
    const rw = await b.table('regulator_weights')
    const comp = str(rw, 'component')
    expect(comp.filter((c) => c === null).length).toBe(3) // AK, MK, ZK protein rows
    expect(comp.includes('')).toBe(false)
    const ms = await b.table('multistart')
    expect(ms.columns.start.dtype).toBe('int64')
    expect(ms.columns.selected.dtype).toBe('bool')
    expect(ms.columns.kkt_passed).toBeDefined()
    const arr = await b.array('multistart_params')
    expect(arr.shape).toEqual([4, 13])
  })
})

describe('null is not 0', () => {
  it('keeps nulls in float, bool and string columns', async () => {
    const b = await LoadedBundle.open(zipSource('variants/nulls'))
    expect(b.verifyState).toBe('verified')
    const obs = await b.table('observed')
    expect(Number.isNaN(num(obs, 'value')[1])).toBe(true)
    expect(obs.columns.value.valid![1]).toBe(0)
    expect(rows(obs, ['value'], [1])[0].value).toBeNull()
    const ko = await b.table('knockouts')
    expect(rows(ko, ['delta_auc'], [0])[0].delta_auc).toBeNull()
    const ovr = await b.table('observed_vs_reconstructed')
    expect(ovr.columns.in_band.values[0]).toBeNull()
    expect(ovr.columns.in_band.values[1]).not.toBeNull()
  })
})

describe('integrity: refused unless opened unverified', () => {
  it('tampered file: sha256 mismatch, refused, file named', async () => {
    const e = await refusal('variants/tampered')
    expect(e).toBeInstanceOf(BundleRefused)
    expect((e as BundleRefused).problems.map((p) => [p.kind, p.path])).toContainEqual(['sha256', 'tables/knockouts.parquet'])
    const b = await LoadedBundle.open(zipSource('variants/tampered'), { unverified: true })
    expect(b.verifyState).toBe('unverified')
    expect(b.verified).toBe(false)
  })
  it('a listed file that is absent: refused, file named', async () => {
    const e = (await refusal('variants/missing-listed-file')) as BundleRefused
    expect(e.problems).toEqual([expect.objectContaining({ kind: 'absent', path: 'tables/curve_similarity.parquet' })])
  })
  it('wrong dtype: refused', async () => {
    const e = (await refusal('variants/wrong-dtype')) as BundleRefused
    expect(e.problems.map((p) => p.kind)).toContain('dtype')
    expect(e.problems[0].message).toMatch(/edge_weights\.alpha/)
  })
  it('null in a non-nullable column: refused', async () => {
    const e = (await refusal('variants/null-in-nonnullable')) as BundleRefused
    expect(e.problems).toEqual([expect.objectContaining({ kind: 'nullability' })])
    expect(e.problems[0].message).toMatch(/edge_weights\.kinase/)
  })
})

describe('warnings only', () => {
  it('unlisted extra file', async () => {
    const b = await LoadedBundle.open(zipSource('variants/unlisted-file'))
    expect(b.verifyState).toBe('verified')
    expect(b.warnings.join()).toMatch(/notes\/extra\.txt/)
  })
  it('non-core table absent with a reason in manifest.missing: no warning, reason available', async () => {
    const b = await LoadedBundle.open(zipSource('variants/noncore-missing-listed'))
    expect(b.warnings).toEqual([])
    expect(b.hasTable('control_dag')).toBe(false)
    expect(b.missingReason('control_dag')).toMatch(/kinopt-vis test/)
  })
  it('non-core table absent without a reason: warning', async () => {
    const b = await LoadedBundle.open(zipSource('variants/noncore-missing-unlisted'))
    expect(b.warnings.join()).toMatch(/control_dag/)
  })
  it('newer minor (1.2) with an extra table and column: opens with a notice', async () => {
    const b = await LoadedBundle.open(zipSource('1.1/newer-minor'))
    expect(b.contract).toBe('1.1')
    expect(b.verifyState).toBe('verified')
    expect(b.notices.join()).toMatch(/1\.2 is newer/)
    expect(b.unknownTables().map((f) => f.table)).toEqual(['future_table'])
    const m = await b.table('metrics')
    expect(m.columns.future_column).toBeDefined()
  })
})

describe('hard refusals (no unverified open)', () => {
  it('a bundle that says 1.1 but has only the fields of 1.0', async () => {
    const e = (await refusal('variants/newer-minor')) as ContractError
    expect(e.kind).toBe('invalid-manifest')
    expect(e.message).toMatch(/schema 1\.1/)
    expect(e.details.join()).toMatch(/loss|identifiers/)
  })
  it('unsupported major 2.0', async () => {
    const e = await refusal('variants/schema-2')
    expect(e).toBeInstanceOf(ContractError)
    expect((e as ContractError).kind).toBe('unsupported-version')
    expect(e.message).toMatch(/supports major version\(s\) 1/)
    await expect(LoadedBundle.open(zipSource('variants/schema-2'), { unverified: true })).rejects.toBeInstanceOf(ContractError)
  })
  it('bundle_schema as a number', async () => {
    const e = (await refusal('variants/schema-number')) as ContractError
    expect(e.kind).toBe('invalid-manifest')
    expect(e.message).toMatch(/must be a string/)
  })
  it('core table missing', async () => {
    const e = (await refusal('variants/core-missing')) as ContractError
    expect(e.kind).toBe('missing-core')
    expect(e.details).toEqual(['edge_weights'])
    expect(coreTables('1.0')).toContain('edge_weights')
  })
  it('not a bundle', async () => {
    const { MemorySource } = await import('../../src/lib/sources/memory')
    expect(() => new MemorySource('x', { 'a.txt': new Uint8Array([1]) })).toThrow(/not a KinOpt run bundle/)
  })
})

describe('empty tables', () => {
  it('a 0-row table (control_dag of the synthetic run: no EGFR) still has its contract columns', async () => {
    const b = await LoadedBundle.open(zipSource('synthetic'))
    const t = await b.table('control_dag')
    expect(t.rows).toBe(0)
    expect(Object.keys(t.columns).sort()).toEqual(['delta_auc_abs', 'kinase', 'psite', 'sign', 'source', 'source_kind', 'target', 'target_kind', 'weight'])
    expect(str(t, 'source')).toEqual([])
  })
})
