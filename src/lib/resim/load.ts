/** Read the model input of the resim engine from a bundle: α, β, resim/kinase_series and resim/model.json. */
import type { LoadedBundle } from '../model/bundle'
import { num, str } from '../transforms/table'
import { Model, seriesKey, type ModelInput, type Transform } from './engine'

export interface ResimBundle {
  input: ModelInput
  transform: Transform
  model: Model
  /** Problems found (e.g. kinase_series times differ from manifest.config.time_points). */
  notes: string[]
}

const cache = new WeakMap<object, Promise<ResimBundle>>()

export function canResim(b: LoadedBundle): boolean {
  return b.hasTable('edge_weights') && b.hasTable('regulator_weights') && b.hasTable('kinase_series') && !!b.fileEntry('resim/model.json')
}

export function loadResim(b: LoadedBundle): Promise<ResimBundle> {
  let p = cache.get(b)
  if (!p) {
    p = (async () => {
      const [ew, rw, ks, model] = await Promise.all([b.table('edge_weights'), b.table('regulator_weights'), b.table('kinase_series'), b.json<{ transform?: string }>('resim/model.json')])
      const notes: string[] = []
      const KT = num(ks, 'time')
      const time = [...new Set(Array.from(KT))].sort((a, c) => a - c)
      const cfg = b.meta.config.time_points
      if (Array.isArray(cfg) && (cfg.length !== time.length || cfg.some((t, i) => Math.abs(Number(t) - time[i]) > 1e-12)))
        notes.push(`resim/kinase_series times (${time.join(', ')}) differ from manifest.config.time_points (${cfg.join(', ')}).`)
      const ti = new Map(time.map((t, i) => [t, i]))
      const series = new Map<string, Float64Array>()
      const K = str(ks, 'kinase'), C = str(ks, 'component'), V = num(ks, 'value')
      for (let i = 0; i < ks.rows; i++) {
        const key = seriesKey(K[i]!, C[i] ?? '')
        const y = series.get(key) ?? series.set(key, new Float64Array(time.length).fill(NaN)).get(key)!
        y[ti.get(KT[i])!] = V[i]
      }
      const P = str(ew, 'protein'), S = str(ew, 'psite'), EK = str(ew, 'kinase'), A = num(ew, 'alpha')
      const edges = Array.from({ length: ew.rows }, (_, i) => ({ protein: P[i]!, psite: S[i] ?? '', kinase: EK[i]!, alpha: A[i] }))
      const RK = str(rw, 'kinase'), RC = str(rw, 'component'), B = num(rw, 'beta')
      const betas = Array.from({ length: rw.rows }, (_, i) => ({ kinase: RK[i]!, component: RC[i] ?? '', beta: B[i] }))
      const input: ModelInput = { time, edges, betas, series }
      const t = (model.transform ?? b.meta.modelVariant ?? 'none') as Transform
      return { input, transform: t, model: new Model(input), notes }
    })()
    cache.set(b, p)
  }
  return p
}
