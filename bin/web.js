#!/usr/bin/env node
import { createApp } from '../src/webServer.js';
import { loadWebConfig } from '../src/config.js';

function main() {
  try {
    process.loadEnvFile();
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }

  const app = createApp();
  const { port } = loadWebConfig();

  app.listen(port, () => {
    console.log(`Coupa Data Helper web UI listening on http://localhost:${port}`);
  });
}

main();
