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

  // Bind 0.0.0.0: hosting platforms (Railway, etc.) route to the container
  // over a network interface, not just localhost.
  app.listen(port, '0.0.0.0', () => {
    console.log(`Coupa Data Helper web UI listening on port ${port}`);
  });
}

try {
  main();
} catch (err) {
  console.error(`Startup failed: ${err.message}`);
  process.exit(1);
}
