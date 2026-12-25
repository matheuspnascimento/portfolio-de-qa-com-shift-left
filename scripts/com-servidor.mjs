// Sobe a LojaQA em uma porta livre, espera ficar saudável, executa o comando e encerra o servidor.
// Uso: node scripts/com-servidor.mjs <comando> [args...]
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error('Uso: node scripts/com-servidor.mjs <comando> [args...]');
  process.exit(2);
}

const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

const port = process.env.PORT ?? String(await freePort());
const baseUrl = `http://localhost:${port}`;
// Credenciais apenas da instância local e descartável de teste.
const testEnv = {
  ...process.env,
  PORT: port,
  ENABLE_TEST_SUPPORT: 'true',
  ADMIN_EMAIL: 'admin@lojaqa.test',
  ADMIN_PASSWORD: 'Admin1234',
  API_BASE_URL: baseUrl,
  CYPRESS_BASE_URL: baseUrl,
};

const server = spawn(process.execPath, ['src/server.js'], {
  cwd: fileURLToPath(new URL('../app', import.meta.url)),
  env: testEnv,
  stdio: ['ignore', 'ignore', 'inherit'],
});
let serverExited = false;
server.once('exit', () => (serverExited = true));
const stop = () => serverExited || server.kill();
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    stop();
    process.exit(130);
  });
}

async function waitUntilHealthy(timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (serverExited) throw new Error('o servidor encerrou antes de responder');
    try {
      if ((await fetch(`${baseUrl}/api/health`)).ok) return;
    } catch {
      // ainda subindo
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`o servidor não respondeu em ${timeoutMs} ms`);
}

try {
  await waitUntilHealthy();
  process.exitCode = await new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: testEnv, stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', (code) => resolve(code ?? 1));
  });
} catch (error) {
  console.error(`com-servidor: ${error.message}`);
  process.exitCode = 1;
} finally {
  stop();
}
