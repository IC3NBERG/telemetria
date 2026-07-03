import { spawn } from 'child_process'
import { createServer } from 'vite'
import * as esbuild from 'esbuild'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const outDir = path.join(root, 'dist-electron')

fs.mkdirSync(outDir, { recursive: true })

async function compileElectron() {
  const entryPoints = [
    path.join(root, 'electron/main.ts'),
    path.join(root, 'electron/preload.ts'),
    path.join(root, 'electron/database/worker.ts'),
  ]
  await esbuild.build({
    entryPoints,
    outdir: outDir,
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'cjs',
    sourcemap: true,
    external: ['electron', 'better-sqlite3', 'electron-store', 'electron-updater'],
  })
  console.log('[esbuild] electron compiled')
}

async function main() {
  await compileElectron()

  const vite = await createServer({
    configFile: path.join(root, 'vite.config.ts'),
    root,
  })
  await vite.listen()
  console.log('[vite] dev server on http://localhost:5173')

  let electronProcess = null

  function startElectron() {
    if (electronProcess) electronProcess.kill()
    const electronBin = path.join(root, 'node_modules', '.bin', 'electron')
    electronProcess = spawn(electronBin, ['.', '--dev'], {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, NODE_ENV: 'development' },
    })
    electronProcess.on('exit', (code) => {
      if (code !== 0) console.log(`[electron] exited with code ${code}`)
    })
  }

  startElectron()

  fs.watch(path.join(root, 'electron'), { recursive: true }, async () => {
    await compileElectron()
    startElectron()
  })

  process.on('SIGINT', () => {
    if (electronProcess) electronProcess.kill()
    vite.close()
    process.exit(0)
  })
}

main().catch(console.error)
