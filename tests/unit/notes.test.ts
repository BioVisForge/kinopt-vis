import { describe, expect, it } from 'vitest'
import { bundleLicences, downloadHeader, exportNotes, lossIssue, noRedistribution, panelNotes, priorNote, sameLoss } from '../../src/lib/derive/notes'
import { compareRuns } from '../../src/lib/derive/compare'
import { nearBestStarts, type StartRow } from '../../src/lib/derive/starts'
import { deltasCsv } from '../../src/lib/compare/report'
import { csvWithHeader, provenanceOf } from '../../src/lib/export/formats'
import { PANELS } from '../../src/lib/panels/registry'
import { availability } from '../../src/lib/panels/availability'
import { LoadedBundle } from '../../src/lib/model/bundle'
import { zipSource } from './helpers'

const open = (n: string) => LoadedBundle.open(zipSource(n))
const panel = (id: string) => PANELS.find((p) => p.id === id)!

describe('notes', () => {
  it('a 1.0 run with the weighted loss: check this fit; version 2: no such note', async () => {
    expect(lossIssue(await open('synthetic'))).toMatch(/^Check this fit/)
    expect(lossIssue(await open('1.1/limits'))).toBeNull()
  })
  it('conditional α on panels that use α, and only there', async () => {
    const b = await open('1.1/limits')
    expect(panelNotes(b, panel('w-alpha-site')).join()).toMatch(/conditional α.*QK.*SUB3 T_30/)
    expect(panelNotes(b, panel('ctl-load')).join()).toMatch(/conditional α/)
    expect(panelNotes(b, panel('in-degree'))).toEqual([])
    expect(panelNotes(b, panel('fit-site'))).toEqual([])
    expect(downloadHeader(b)).toMatch(/# network_licence: CC-BY.*\n# note: †.*\n# note: The licences/)
    expect(downloadHeader(await open('synthetic'))).toBe('')
    expect(panelNotes(await open('1.1/example'), panel('w-alpha-site'))).toEqual([])
  })
  it('the loss type and version beside objectives', async () => {
    expect(panelNotes(await open('1.1/example'), panel('ms-rank')).join()).toMatch(/weighted, version 2/)
    expect(sameLoss({ type: 'base', version: 1, formula: null, declared: false }, { type: 'base', version: 2, formula: null, declared: true })).toBe(false)
  })
  it('licences: shown with the export, a warning if redistribution is not allowed', async () => {
    const b = await open('1.1/limits'), free = await open('1.1/example')
    expect(bundleLicences(b)).toBe('CC-BY-NC-SA-4.0 (non-commercial use only, no redistribution)')
    expect([noRedistribution(b), noRedistribution(free)]).toEqual([true, false])
    expect(exportNotes(b, panel('fit-site')).join()).toMatch(/do not allow redistribution/)
    expect(bundleLicences(await open('synthetic'))).toBeNull()
  })
  it('a prior is named', async () => {
    const b = await open('1.1/example')
    expect(priorNote(b)).toBeNull()
    b.meta.prior = { source: 'ptmlink', strength: 0.1, key: 'k', licences: { licences: ['X'], nonCommercial: false, noRedistribution: true, notes: [] } }
    expect(priorNote(b)).toMatch(/ptmlink \(strength 0.1\)/)
    expect(noRedistribution(b)).toBe(true)
  })
  it('the CSV header has the licence and the notes', async () => {
    const b = await open('1.1/limits')
    const t = { id: 'x', title: 'x', caption: 'x', component: null as never, props: {}, bundleIds: ['kopt-1'], commits: ['c'], licences: bundleLicences(b)!, notes: exportNotes(b, panel('w-alpha-site')) }
    const csv = csvWithHeader(t, provenanceOf(t), b.names.withIds([{ site: 'SUB3 T_30 †', kinase: 'ZK', alpha: 1 }]))
    expect(csv).toMatch(/# network_licence: CC-BY-NC-SA-4.0/)
    expect(csv).toMatch(/# note: †: conditional α/)
    expect(csv).toMatch(/SUB3 T_30,ZK,1,Z9ZZS3-T-30-phospho,Z9ZZK4,true/)
  })
  it('every panel of the 1.1 bundles is available', async () => {
    for (const n of ['1.1/example', '1.1/limits']) for (const p of PANELS) expect(availability(p, await open(n)), `${n} ${p.id}`).toEqual({ ok: true, reason: null })
  })
})

describe('comparison across schema versions', () => {
  it('different loss versions: no objective difference, and the identifiers are explained', async () => {
    const c = await compareRuns(await open('synthetic'), await open('1.1/example'))
    expect(c.sameObjective).toBe(false)
    const o = c.metrics.filter((m) => /^objective/i.test(m.metric))
    expect(o.length).toBeGreaterThan(0)
    expect(o.every((m) => m.delta === null)).toBe(true)
    expect(c.notes.join()).toMatch(/UniProt accession.*not comparable/)
  })
  it('two 1.1 runs: paired by id, named by symbol, † kept, ids in the CSV', async () => {
    const c = await compareRuns(await open('1.1/example'), await open('1.1/limits'))
    expect([c.sameObjective, c.params.onlyA, c.params.onlyB]).toEqual([true, [], []])
    expect(c.params.pairs.map((p) => p.name)).toContain('α SUB3 T_30 † ← ZK')
    expect(JSON.stringify([c.params, c.sitesOnlyA])).not.toMatch(/Z9ZZ/)
    expect(deltasCsv(c)).toMatch(/α SUB3 T_30 † ← ZK,.*α Z9ZZS3 T_30 ← Z9ZZK4/)
  })
  it('different priors: the penalty is in the objective, so no difference', async () => {
    const a = await open('1.1/example'), b = await open('1.1/example')
    b.meta.prior = { source: 'ptmlink', strength: 5, key: 'k', licences: { licences: ['X'], nonCommercial: false, noRedistribution: false, notes: [] } }
    const c = await compareRuns(a, b)
    expect(c.sameObjective).toBe(false)
    expect(c.metrics.filter((m) => /^objective/i.test(m.metric)).every((m) => m.delta === null)).toBe(true)
    expect(c.notes.join()).toMatch(/different prior on α.*Run B: α were fitted with a prior/)
  })
  it('equal labels of different proteins keep their own ids', async () => {
    const csv = deltasCsv(await compareRuns(await open('synthetic'), await open('1.1/example')))
    const line = (kind: string) => csv.split('\n').find((l) => l.startsWith(`${kind},α SUB1 S_10 ← ZK`))
    expect(line('weight_only_in_A')).toMatch(/,α SUB1 S_10 ← ZK$/)
    expect(line('weight_only_in_B')).toMatch(/,α Z9ZZS1 S_10 ← Z9ZZK4$/)
  })
  it('two 1.0 runs compare as before', async () => {
    const c = await compareRuns(await open('synthetic'), await open('synthetic-clip'))
    expect(c.sameObjective).toBe(true)
    expect(deltasCsv(c)).toContain('kind,key,time,a,b,delta,ratio\n')
  })
})

describe('near-best starts', () => {
  const row = (start: number, objective: number | null, accepted = true) => ({ start, objective, accepted }) as StartRow
  it('leaves out accepted starts with a clearly worse objective', () => {
    expect([...nearBestStarts([row(0, 1), row(1, 1.0005), row(2, 1.3), row(3, 0.5, false), row(4, null)])]).toEqual([0, 1])
    expect(nearBestStarts([]).size).toBe(0)
  })
})
