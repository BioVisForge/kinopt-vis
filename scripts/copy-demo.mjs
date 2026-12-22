// Copy the synthetic bundles (written by KinOpt on its shipped example; no real data) into dist/demo/ so the
// hosted demo can offer them. Adapted from phoskintime-vis scripts/copy-demo.mjs (see NOTICE).
import { mkdirSync, copyFileSync } from 'node:fs'
mkdirSync('dist/demo', { recursive: true })
for (const n of ['synthetic', 'synthetic-clip', 'synthetic-softplus']) copyFileSync(`tests/fixtures/${n}.kinopt.zip`, `dist/demo/${n}.kinopt.zip`)
copyFileSync('tests/fixtures/1.1/example.kinopt.zip', 'dist/demo/example-1.1.kinopt.zip')
console.log('demo bundles copied to dist/demo/')
