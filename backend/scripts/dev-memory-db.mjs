// Zero-setup dev mode: starts an in-memory MongoDB, then the API in watch mode
// pointed at it. Data is lost on exit. Usage: npm run start:dev:memory
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri('auth-app');
console.log(`[dev-memory-db] in-memory MongoDB ready at ${uri}`);

const env = { ...process.env, MONGODB_URI: uri };
// Real environment variables win over backend/.env, so only fill gaps here.
env.JWT_ACCESS_SECRET ??= randomBytes(48).toString('base64url');

const api = spawn('npx', ['nest', 'start', '--watch'], { stdio: 'inherit', shell: true, env });

const shutdown = async (code = 0) => {
  api.kill();
  await mongo.stop();
  process.exit(code);
};
process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
api.on('exit', (code) => void shutdown(code ?? 0));
