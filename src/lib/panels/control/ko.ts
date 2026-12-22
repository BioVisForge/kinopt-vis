import type { LoadedBundle } from '../../model/bundle'
import { num, str } from '../../transforms/table'
import { siteKey } from '../common'

export interface Ko {
  key: string
  site: string
  protein: string
  psite: string | null
  kinase: string
  kinaseId: string
  dAuc: number | null
  dPeak: number | null
  baseline: number | null
  knockout: number | null
  rank: number | null
}
const v = (x: number) => (Number.isFinite(x) ? x : null)

export async function koRows(b: LoadedBundle): Promise<Ko[]> {
  const t = await b.table('knockouts')
  const P = str(t, 'protein'), S = str(t, 'psite'), K = str(t, 'kinase'), A = num(t, 'delta_auc_abs'), PK = num(t, 'delta_peak_abs'), BA = num(t, 'baseline_auc_abs'), KA = num(t, 'knockout_auc_abs'), R = num(t, 'ko_rank_site')
  return Array.from({ length: t.rows }, (_, i) => ({ key: siteKey(P[i]!, S[i]), site: b.names.site(P[i]!, S[i]), protein: P[i]!, psite: S[i], kinase: b.names.protein(K[i]!), kinaseId: K[i]!, dAuc: v(A[i]), dPeak: v(PK[i]), baseline: v(BA[i]), knockout: v(KA[i]), rank: v(R[i]) }))
}

export const SIGN_NOTE = 'ΔAUC = baseline − knockout of the site’s |AUC| (KinOpt’s delta_auc_abs): positive means removing the kinase lowers the site, an activating edge (the former app’s convention); negative, a suppressing edge.'
