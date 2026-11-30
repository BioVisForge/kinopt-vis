import { BundleRefused, LoadedBundle } from '../model/bundle'
import { ContractError } from '../contracts/index'
import type { DataSource } from '../sources/types'
import type { Format } from '../export/formats'
import type { FitIssue } from '../export/compose'
import type { ExportTarget } from '../export/render'

export interface LoadError {
  label: string
  message: string
  kind: string
  details: string[]
  /** Set when the bundle was refused for integrity problems: opens it anyway, unverified. */
  openUnverified?: () => Promise<void>
}

/** Navigation by scientific question (docs/design/MAPPING.md §9). */
export const SECTIONS = [
  { id: 'overview', label: 'Overview', hint: 'Run summary, verification, model, checks, provenance' },
  { id: 'inputs', label: 'Inputs & coverage', hint: 'Kinases per site, sites per kinase, data availability, observed ranges' },
  { id: 'fit', label: 'Fit quality', hint: 'Observed vs estimated, residuals, R² per site, curve similarity' },
  { id: 'activity', label: 'Kinase activities', hint: 'a_k(t), activity summary, β-site detail' },
  { id: 'weights', label: 'α / β weights', hint: 'α composition and vertices, signed β, bound pressure' },
  { id: 'control', label: 'Contributions & knockouts', hint: 'Decomposition, dominance, fragility, load, knockout effects' },
  { id: 'network', label: 'Network', hint: 'Kinase → site network, control DAG' },
  { id: 'starts', label: 'Starts & identifiability', hint: 'Objective by start, spread of weights, dominance agreement, KKT per start' },
  { id: 'diag', label: 'Diagnostics', hint: 'Constraints, KKT, reconstruction, negative predictions, other tables' },
  { id: 'compare', label: 'Compare', hint: 'Run A vs run B' },
  { id: 'whatif', label: 'What-if', hint: 'Knockouts and α/β edits recomputed in the browser' },
] as const
export type SectionId = (typeof SECTIONS)[number]['id']

export interface Route {
  section: SectionId
  panel: string | null
  params: Record<string, string>
}

function parseHash(h: string): Route {
  const m = /^#\/([a-z]+)(?:\/([A-Za-z0-9-]+))?(?:\?(.*))?$/.exec(h)
  const ids = SECTIONS.map((s) => s.id) as string[]
  if (!m || !ids.includes(m[1])) return { section: 'overview', panel: null, params: {} }
  return { section: m[1] as SectionId, panel: m[2] ?? null, params: Object.fromEntries(new URLSearchParams(m[3] ?? '')) }
}

export type CtxKey = 'site' | 'kinase' | 'protein'

export function hashFor(section: SectionId, panel: string | null, ctx: Partial<Record<CtxKey, string | null>>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(ctx)) if (v) q.set(k, v)
  const qs = q.toString()
  return `#/${section}${panel ? '/' + panel : ''}${qs ? '?' + qs : ''}`
}

class AppState {
  bundles = $state<LoadedBundle[]>([])
  errors = $state<LoadError[]>([])
  activeId = $state<string | null>(null)
  compareA = $state<string | null>(null)
  compareB = $state<string | null>(null)
  /** Draw many-line panels on canvas instead of SVG. */
  rawLines = $state(false)
  verifyProgress = $state<Record<string, string>>({})

  route = $state<Route>({ section: 'overview', panel: null, params: {} })
  /** Global context: drives every dependent panel. */
  /** site = "protein:psite" (psite empty for a protein row); protein = root of the control DAG. */
  ctx = $state<Record<CtxKey, string | null>>({ site: null, kinase: null, protein: null })
  theme = $state<'light' | 'dark'>('light')
  density = $state<'comfortable' | 'compact'>('comfortable')
  sidebarOpen = $state(true)
  inspectorOpen = $state(true)
  /** Mirrors the palette dialog (read-only for callers): open and close it through openPalette / closePalette. */
  paletteOpen = $state(false)
  /** Set by CommandPalette: acts on the dialog directly, so a key press can never be lost to a stale flag. */
  paletteApi: { open(): void; close(): void } | null = null
  openPalette() {
    this.paletteApi?.open()
  }
  closePalette() {
    this.paletteApi?.close()
  }
  /** Panel whose definition the inspector shows. */
  focusPanel = $state<string | null>(null)
  /** Per-bundle, per-panel local controls (shared by screen and offscreen export renders). */
  private ui = new Map<string, Record<string, unknown>>()
  /** Export dialog: registry panels by id, all panels, or custom targets (comparison sections). */
  export = $state<{ open: boolean; targetIds: string[]; all: boolean; formats?: Format[]; fit?: FitIssue[]; view?: 'full' | 'current'; custom?: { title: string; make: () => Promise<ExportTarget[]> } }>({ open: false, targetIds: [], all: false })
  toast = $state<string | null>(null)

  constructor() {
    if (typeof window === 'undefined') return
    try {
      const t = localStorage.getItem('kov.theme')
      if (t === 'dark' || t === 'light') this.theme = t
      else if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) this.theme = 'dark'
      const d = localStorage.getItem('kov.density')
      if (d === 'compact' || d === 'comfortable') this.density = d
    } catch {
      /* storage unavailable */
    }
    this.readHash()
    window.addEventListener('hashchange', () => this.readHash())
  }

  readHash() {
    const r = parseHash(location.hash)
    this.route = r
    for (const k of ['site', 'kinase', 'protein'] as const) if (r.params[k] !== undefined) this.ctx[k] = r.params[k] || null
  }

  go(section: SectionId, panel: string | null = null) {
    const h = hashFor(section, panel, this.ctx)
    if (location.hash !== h) location.hash = h
    else this.readHash()
  }

  setCtx(k: CtxKey, v: string | null) {
    this.ctx[k] = v
    const h = hashFor(this.route.section, this.route.panel, this.ctx)
    try {
      history.replaceState(null, '', h)
    } catch {
      // Chromium refuses replaceState with a URL on file:// pages (origin "null"): set the hash instead
      if (location.hash !== h) location.hash = h
    }
  }

  setTheme(t: 'light' | 'dark') {
    this.theme = t
    try {
      localStorage.setItem('kov.theme', t)
    } catch {
      /* ignore */
    }
  }

  setDensity(d: 'comfortable' | 'compact') {
    this.density = d
    try {
      localStorage.setItem('kov.density', d)
    } catch {
      /* ignore */
    }
  }

  panelUi<T extends Record<string, unknown>>(bundleId: string, panelId: string, defaults: T): T {
    const key = `${bundleId}|${panelId}`
    let s = this.ui.get(key) as T | undefined
    if (!s) {
      s = proxyState(defaults)
      this.ui.set(key, s)
    }
    return s
  }

  get active(): LoadedBundle | undefined {
    return this.bundles.find((b) => b.meta.bundleId === this.activeId) ?? this.bundles[0]
  }

  byId(id: string | null): LoadedBundle | undefined {
    return this.bundles.find((b) => b.meta.bundleId === id)
  }

  /** Open a bundle; integrity problems refuse it with an "Open unverified" action (decision 3). */
  async open(source: DataSource, opts: { unverified?: boolean } = {}): Promise<LoadedBundle | null> {
    const key = source.label
    this.verifyProgress[key] = 'checking…'
    try {
      const b = await LoadedBundle.open(source, { unverified: opts.unverified, onProgress: (d, n) => (this.verifyProgress[key] = `checking ${d}/${n}`) })
      if (this.bundles.some((x) => x.meta.bundleId === b.meta.bundleId)) {
        this.activeId = b.meta.bundleId
        return this.byId(b.meta.bundleId) ?? null
      }
      this.bundles = [...this.bundles, b]
      this.activeId = b.meta.bundleId
      if (!this.compareA) this.compareA = b.meta.bundleId
      else if (!this.compareB) this.compareB = b.meta.bundleId
      b.prefetch('estimated')
      b.prefetch('observed')
      return b
    } catch (e) {
      if (e instanceof BundleRefused) {
        const err: LoadError = {
          label: source.label,
          message: `Refused: the bundle failed its integrity checks (${e.problems.length} problem${e.problems.length === 1 ? '' : 's'}). It may have been changed or damaged after KinOpt wrote it.`,
          kind: 'refused',
          details: e.problems.map((p) => p.message),
        }
        err.openUnverified = async () => {
          this.errors = this.errors.filter((x) => x !== err)
          await this.open(source, { unverified: true })
        }
        this.errors = [...this.errors, err]
        return null
      }
      const ce = e instanceof ContractError ? e : null
      this.errors = [...this.errors, { label: source.label, message: (e as Error).message, kind: ce?.kind ?? 'error', details: ce?.details ?? [] }]
      return null
    } finally {
      delete this.verifyProgress[key]
    }
  }

  remove(id: string) {
    this.bundles = this.bundles.filter((b) => b.meta.bundleId !== id)
    if (this.compareA === id) this.compareA = null
    if (this.compareB === id) this.compareB = null
  }
}

function proxyState<T extends Record<string, unknown>>(v: T): T {
  const s = $state(v)
  return s
}

export const app = new AppState()

/** Pick the global value when the list has it, else the first entry. */
export function pick(value: string | null | undefined, list: string[]): string {
  return value && list.includes(value) ? value : (list[0] ?? '')
}
