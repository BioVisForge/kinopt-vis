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
    const known = this.labelOfCanonical.get(id)
    if (known) return known
    // a site that was not fitted is in no table of the fit; its protein may still have a symbol
    const m = /^(.+)-([A-Z][a-z]*)-(\d+)-[a-z]+$/.exec(id)
    return m && this.label.has(m[1]) ? this.site(m[1], `${m[2]}_${m[3]}`) : this.protein(id)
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
      for (const k of ['protein', 'kinase', 'dominant_kinase', 'dominant_before', 'dominant_after']) if (k in out) add(`${k}_id`, id(out[k]))
      if ('alpha' in out && 'site' in out) add('conditional', conditional.has(String(out.site)))
      return out
    })
  }
}

/**
 * Read the names of an opened bundle. `table` decodes a table without waiting for a frame. An unverified bundle may hold
 * tables that cannot be decoded: each is skipped on its own, and its ids then stay as labels.
 */
export async function loadNames(b: LoadedBundle, table: (name: string) => Promise<Table>): Promise<Names> {
  if (!b.hasTable('edge_weights', ['gene', 'kinase_gene', 'site_id'])) return new Names()
  const symbols: [string, string | null][] = []
  const sites: [string, string | null, string | null][] = []
  const conditional: string[] = []
  // kinases without data are in no table of the fit
  for (const k of [...(b.meta.kinaseData?.without ?? []), ...(b.meta.kinaseData?.withData ?? [])]) symbols.push([k.kinase, k.gene])
  /** table, [id column, symbol column] pairs, protein and site columns */
  const SOURCES: [string, [string, string][], [string, string] | null][] = [
    ['edge_weights', [['protein', 'gene'], ['kinase', 'kinase_gene']], ['protein', 'psite']],
    ['regulator_weights', [['kinase', 'kinase_gene']], null],
    ['observed', [['entity', 'gene']], ['entity', 'site']],
    ['dropped_kinase_edges', [['protein', 'gene'], ['kinase', 'kinase_gene']], ['protein', 'psite']],
  ]
  const read = async ([name, genes, site]: (typeof SOURCES)[number]) => {
    if (!b.hasTable(name)) return
    const t = await table(name)
    for (const [id, gene] of genes) {
      if (!has(t, id) || !has(t, gene)) continue
      const G = str(t, gene)
      str(t, id).forEach((x, i) => x && symbols.push([x, G[i]]))
    }
    if (!site || !has(t, site[0]) || !has(t, site[1])) return
    const P = str(t, site[0]), S = str(t, site[1]), C = has(t, 'site_id') ? str(t, 'site_id') : null
    const flag = name === 'edge_weights' && has(t, 'conditional') ? bool(t, 'conditional') : null
    P.forEach((p, i) => {
      if (!p) return
      sites.push([p, S[i], C?.[i] ?? null])
      if (flag?.[i] === true) conditional.push(siteKey(p, S[i]))
    })
  }
  await Promise.all(SOURCES.map((x) => read(x).catch((e) => {
    if (b.verified) throw e
  })))
  return new Names({ symbols, sites, conditional })
}
