/**
 * Display names of a bundle. Since bundle schema 1.1 the key columns (protein, kinase, entity) hold UniProt accessions
 * and gene symbols come in separate, nullable, display-only columns. Everything that joins, filters or goes into the URL
 * uses the ids; only labels go through this lookup. Bundles without ids (1.0) keep their names unchanged.
 */
import type { LoadedBundle } from './bundle'
import type { Table } from './types'
import { bool, has, str } from '../transforms/table'
import { siteKey, siteLabel } from '../panels/common'

/** Marks a site whose α are conditional: it lost a kinase that has no data. */
export const CONDITIONAL_MARK = ' †'

export interface NameSources {
  /** id → symbol (null: none). The first symbol of an id wins. */
  symbols: Iterable<[string, string | null]>
  /** (protein id, psite, canonical site id) */
  sites?: Iterable<[string, string | null, string | null]>
  /** siteKey of the sites with conditional α. */
  conditional?: Iterable<string>
}

export class Names {
  private readonly label = new Map<string, string>()
  private readonly idOf = new Map<string, string>()
  private readonly canonicalOf = new Map<string, string>()
  private readonly labelOfCanonical = new Map<string, string>()
  private readonly conditionalKeys: Set<string>
  /** The bundle names proteins by id (schema 1.1 or newer). */
  readonly hasIds: boolean

  constructor(src: NameSources | null = null) {
    this.hasIds = src !== null
    this.conditionalKeys = new Set(src?.conditional ?? [])
    if (!src) return
    const symbol = new Map<string, string | null>()
    for (const [id, s] of src.symbols) if (!symbol.get(id)) symbol.set(id, s || null)
    const uses = new Map<string, number>()
    for (const [id, s] of symbol) uses.set(s ?? id, (uses.get(s ?? id) ?? 0) + 1)
    for (const [id, s] of symbol) {
      const l = s === null ? id : uses.get(s)! > 1 ? `${s} (${id})` : s
      this.label.set(id, l)
      this.idOf.set(l, id)
    }
    for (const [p, ps, canonical] of src.sites ?? []) {
      const l = this.site(p, ps)
      if (!canonical) continue
      this.canonicalOf.set(l, canonical)
      this.labelOfCanonical.set(canonical, l)
    }
  }

  /** Symbol of a protein or kinase id, or the id if it has none. */
  protein(id: string): string {
    return this.label.get(id) ?? id
  }

  /** `mark`: add † if the site's α are conditional (for labels next to an α). */
  site(protein: string, psite: string | null, mark = false): string {
    return siteLabel(this.protein(protein), psite) + (mark && this.isConditional(protein, psite) ? CONDITIONAL_MARK : '')
  }

  isConditional(protein: string, psite: string | null): boolean {
    return this.conditionalKeys.has(siteKey(protein, psite))
  }

  /** Label of a canonical id (P04637, or P04637-S-15-phospho); the id itself if the bundle does not name it. */
  canonical(id: string): string {
    return this.labelOfCanonical.get(id) ?? this.protein(id)
  }

  /** KinOpt's composed labels ("sum alpha P04637 S_15", "P04637|S_15", "kin::P04637") with symbols for the ids. */
  text(s: string): string {
    return this.label.size ? s.replace(/[^\s|:]+/g, (t) => this.protein(t)) : s
  }

  /** { id } for rows whose label is composed; nothing for bundles without ids. */
  idColumn(id: string): { id?: string } {
    return this.hasIds ? { id } : {}
  }

  /** Data rows for people and files: labels without the † mark, and the ids (and the conditional flag of an α) beside them. */
  withIds(rows: Record<string, unknown>[]): Record<string, unknown>[] {
    if (!this.hasIds) return rows
    const conditional = new Set([...this.conditionalKeys].map((k) => {
      const i = k.indexOf(':')
      return this.site(k.slice(0, i), k.slice(i + 1) || null)
    }))
    return rows.map((r) => {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(r)) out[k] = typeof v === 'string' ? v.replaceAll(CONDITIONAL_MARK, '') : v
      const add = (k: string, v: unknown) => {
        if (!(k in out)) out[k] = v
      }
      const id = (v: unknown) => (typeof v === 'string' ? (this.idOf.get(v) ?? null) : null)
      if ('site' in out) add('site_id', this.canonicalOf.get(String(out.site)) ?? null)
      for (const k of ['protein', 'kinase', 'dominant_kinase']) if (k in out) add(`${k}_id`, id(out[k]))
      if ('alpha' in out && 'site' in out) add('conditional', conditional.has(String(out.site)))
      return out
    })
  }
}

/** Read the names of an opened bundle. `table` decodes a table without waiting for a frame. */
export async function loadNames(b: LoadedBundle, table: (name: string) => Promise<Table>): Promise<Names> {
  if (!b.hasTable('edge_weights', ['gene', 'kinase_gene', 'site_id'])) return new Names()
  const [ew, rw, obs] = await Promise.all(['edge_weights', 'regulator_weights', 'observed'].map(table))
  const symbols: [string, string | null][] = []
  const sites: [string, string | null, string | null][] = []
  const pairs = (t: Table, id: string, gene: string) => {
    if (!has(t, id) || !has(t, gene)) return
    const G = str(t, gene)
    str(t, id).forEach((x, i) => x && symbols.push([x, G[i]]))
  }
  pairs(ew, 'protein', 'gene')
  pairs(ew, 'kinase', 'kinase_gene')
  pairs(rw, 'kinase', 'kinase_gene')
  pairs(obs, 'entity', 'gene')
  // kinases without data are in no fitted table
  for (const k of [...(b.meta.kinaseData?.without ?? []), ...(b.meta.kinaseData?.withData ?? [])]) symbols.push([k.kinase, k.gene])
  const P = str(ew, 'protein'), S = str(ew, 'psite'), C = str(ew, 'site_id')
  for (let i = 0; i < ew.rows; i++) sites.push([P[i]!, S[i], C[i]])
  const E = str(obs, 'entity'), OS = str(obs, 'site'), OC = has(obs, 'site_id') ? str(obs, 'site_id') : null
  for (let i = 0; i < obs.rows; i++) sites.push([E[i]!, OS[i], OC?.[i] ?? null])
  const flag = has(ew, 'conditional') ? bool(ew, 'conditional') : []
  return new Names({ symbols, sites, conditional: P.flatMap((p, i) => (flag[i] === true ? [siteKey(p!, S[i])] : [])) })
}
