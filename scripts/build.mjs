import { build as viteBuild } from 'vite'
import * as esbuild from 'esbuild'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const outDir = path.join(root, 'dist-electron')

fs.mkdirSync(outDir, { recursive: true })

async function build() {
  console.log('[vite] building renderer...')
  await viteBuild({ configFile: path.join(root, 'vite.config.ts'), root })
  console.log('[vite] renderer built')

  console.log('[esbuild] building electron...')
  await esbuild.build({
    entryPoints: [
      path.join(root, 'electron/main.ts'),
      path.join(root, 'electron/preload.ts'),
      path.join(root, 'electron/database/worker.ts'),
    ],
    outdir: outDir,
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'cjs',
    sourcemap: true,
    external: ['electron', 'better-sqlite3', 'electron-store', 'electron-updater'],
  })
  console.log('[esbuild] electron built')

  fs.copyFileSync(
    path.join(root, 'package.json'),
    path.join(outDir, 'package.json'),
  )
  console.log('[build] done')
}

build().catch((err) => {
  console.error(err)
  process.exit(1)
})
