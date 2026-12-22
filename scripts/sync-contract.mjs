// Vendor KinOpt's bundle contract from a local KinOpt clone at a given ref, unchanged, and record its source.
//   node scripts/sync-contract.mjs <path to KinOpt clone> <ref> [--provisional] [--only <version>]
// Reads with `git show <ref>:contracts/kinopt/<version>/…` so the clone's working tree is not touched.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

const [repo, ref, ...rest] = process.argv.slice(2)
if (!repo || !ref) throw new Error('usage: node scripts/sync-contract.mjs <KinOpt clone> <ref> [--provisional]')
const provisional = rest.includes('--provisional')
const only = rest.includes('--only') ? rest[rest.indexOf('--only') + 1] : null
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 1 << 26 })
const commit = git('rev-parse', `${ref}^{commit}`).trim()
const versions = [...new Set(git('ls-tree', '-r', '--name-only', commit, 'contracts/kinopt/').split('\n').filter(Boolean).map((p) => p.split('/')[2]))].filter((v) => !only || v === only)
for (const v of versions) {
  const dir = `contracts/kinopt/${v}`
  mkdirSync(dir, { recursive: true })
  for (const f of ['manifest.schema.json', 'tables.json']) writeFileSync(`${dir}/${f}`, git('show', `${commit}:contracts/kinopt/${v}/${f}`))
  writeFileSync(
    `${dir}/SOURCE.md`,
    `# Source of this contract\n\nCopied unchanged from [KinOpt](https://github.com/bibymaths/KinOpt) \`contracts/kinopt/${v}/\` at\n` +
      `\`${ref}\` = \`${commit}\` by \`scripts/sync-contract.mjs\`.\n\n` +
      (provisional
        ? `**Provisional**: not from a KinOpt release tag. Copy it again from the tag when it exists\n(\`node scripts/sync-contract.mjs <KinOpt clone> <tag> --only ${v}\`), and set \`provisional: false\` in\n\`src/lib/contracts/adapters/v1.ts\`.\n`
        : `Released contract.\n`),
  )
  console.log(`vendored ${dir} from ${ref} (${commit.slice(0, 7)})${provisional ? ', provisional' : ''}`)
}
