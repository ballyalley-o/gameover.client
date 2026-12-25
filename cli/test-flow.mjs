import { spawn, spawnSync, fork } from 'node:child_process'
import { createServer as createNetServer } from 'node:net'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { createServer } from 'vite'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const backend =
  process.env.GAMEOVER_SERVER_ROOT || path.resolve(root, '../../gameover')
const id = randomBytes(8).toString('hex')
const name = `gameover-flow-${id}`
const database = `gameover_test_${id}`
const password = randomBytes(24).toString('hex')
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let container = false,
  vite,
  apiProcess,
  tests
let interrupted = false
const docker = (args, options = {}) => {
  const result = spawnSync('docker', args, { encoding: 'utf8', ...options })
  if (result.error || result.status !== 0)
    throw new Error(
      `Docker ${args[0]} failed: ${result.error?.message || result.stderr.trim()}`
    )
  return result.stdout.trim()
}
const run = (args, cwd, env = process.env) =>
  new Promise((resolve, reject) => {
    tests = spawn(process.execPath, args, { cwd, env, stdio: 'inherit' })
    tests.once('error', reject)
    tests.once('exit', (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`Verification command failed (${code})`))
    )
  })
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    interrupted = true
    tests?.kill(signal)
    apiProcess?.kill(signal)
  })
try {
  await run(
    ['node_modules/typescript/bin/tsc', '--project', 'tsconfig.json'],
    backend
  )
  await run(
    ['node_modules/tsc-alias/dist/bin/index.js', '-p', 'tsconfig.json'],
    backend
  )
  const port = await new Promise((resolve, reject) => {
    const server = createNetServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' ? address.port : 0
      server.close(() => resolve(port))
    })
  })
  process.env.VITE_API_BASE_URL = '/api/v1'
  process.env.GAMEOVER_API_TARGET = `http://127.0.0.1:${port}`
  vite = await createServer({
    root,
    server: { host: '127.0.0.1', port: 0, strictPort: false },
  })
  await vite.listen()
  const origin = `http://127.0.0.1:${vite.httpServer.address().port}`
  docker(
    [
      'run',
      '--detach',
      '--rm',
      '--name',
      name,
      '--label',
      'gameover.disposable-flow=true',
      '--publish',
      '127.0.0.1::5432',
      '--tmpfs',
      '/var/lib/postgresql/data:rw',
      '--env',
      'POSTGRES_USER=gameover_test',
      '--env',
      `POSTGRES_DB=${database}`,
      '--env',
      'POSTGRES_PASSWORD',
      'postgres:16',
    ],
    { env: { ...process.env, POSTGRES_PASSWORD: password } }
  )
  container = true
  const dbPort = docker(['port', name, '5432/tcp']).split(':').at(-1)
  let ready = false
  for (let index = 0; index < 100; index++) {
    if (interrupted) throw new Error('Browser verification interrupted')
    if (
      spawnSync(
        'docker',
        ['exec', name, 'pg_isready', '-U', 'gameover_test', '-d', database],
        { stdio: 'ignore' }
      ).status === 0
    ) {
      ready = true
      break
    }
    await wait(250)
  }
  if (!ready) throw new Error('Disposable PostgreSQL did not become ready')
  let apiLog = ''
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('Test API did not become ready')),
      45000
    )
    apiProcess = fork(path.join(backend, 'cli/serve-test-flow.mjs'), [], {
      cwd: backend,
      execPath: process.execPath,
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      env: {
        ...process.env,
        NODE_ENV: 'test',
        STAGE: 'test',
        GAMEOVER_FLOW_TEST: 'allow',
        PORT: String(port),
        DB_URI: `postgresql://gameover_test:${password}@127.0.0.1:${dbPort}/${database}`,
        JWT_SECRET: 'gameover-disposable-browser-secret',
        COOKIE_NAME: 'token',
        API_VERSION: 'v1',
        ALLOWED_ORIGINS: origin,
        MAX_RATE_LIMIT: '100000',
      },
    })
    apiProcess.stdout.on('data', (data) => {
      apiLog = (apiLog + data).slice(-7000)
    })
    apiProcess.stderr.on('data', (data) => {
      apiLog = (apiLog + data).slice(-7000)
    })
    apiProcess.once('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
    apiProcess.once('exit', (code) => {
      clearTimeout(timer)
      reject(new Error(`Test API exited (${code}): ${apiLog}`))
    })
    apiProcess.on('message', (message) => {
      if (message.ready) {
        clearTimeout(timer)
        resolve()
      }
    })
  })
  console.log(
    'Testing the real browser → Vite proxy → Express → disposable PostgreSQL path.'
  )
  await run(['node_modules/@playwright/test/cli.js', 'test'], root, {
    ...process.env,
    GAMEOVER_E2E_BASE_URL: origin,
  })
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  tests?.kill('SIGTERM')
  if (apiProcess && apiProcess.exitCode === null) {
    apiProcess.kill('SIGTERM')
    await Promise.race([
      new Promise((resolve) => apiProcess.once('exit', resolve)),
      wait(3000),
    ])
    if (apiProcess.exitCode === null) apiProcess.kill('SIGKILL')
  }
  await vite?.close()
  if (container) docker(['rm', '--force', '--volumes', name])
  console.log(
    'Stopped the browser-test servers and removed their disposable database.'
  )
}
