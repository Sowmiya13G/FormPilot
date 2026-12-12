import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';

function findMongodBinary(): string {
  const cacheDir = path.join(process.cwd(), 'node_modules', '.cache', 'mongodb-memory-server');
  if (fs.existsSync(cacheDir)) {
    const entries = fs.readdirSync(cacheDir);
    const binary = entries.find((name) => name.startsWith('mongod-') && !name.endsWith('.md5'));
    if (binary) {
      return path.join(cacheDir, binary);
    }
  }
  return 'mongod';
}

const dbPath = path.join(process.cwd(), '.mongodb');
if (!fs.existsSync(dbPath)) {
  fs.mkdirSync(dbPath, { recursive: true });
}

const binaryPath = findMongodBinary();
console.log(`Starting MongoDB (${binaryPath}) on 127.0.0.1:27017...`);
console.log(`Data directory: ${dbPath}`);

const child = spawn(
  binaryPath,
  ['--dbpath', dbPath, '--port', '27017', '--bind_ip', '127.0.0.1'],
  { stdio: 'inherit' }
);

const shutdown = (signal: NodeJS.Signals) => {
  child.kill(signal);
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
