#!/usr/bin/env node
import { writeFile } from 'node:fs/promises';
import { loadCoupaConfig } from '../src/config.js';
import { fetchAllSupplierInformation, DEFAULT_FIELDS } from '../src/supplierInformation.js';

function parseArgs(argv) {
  const args = { from: 1, to: 1000, batchSize: 50, output: null, fields: null, help: false };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case '--from':
        args.from = Number(argv[++i]);
        break;
      case '--to':
        args.to = Number(argv[++i]);
        break;
      case '--batch-size':
        args.batchSize = Number(argv[++i]);
        break;
      case '--output':
        args.output = argv[++i];
        break;
      case '--fields':
        args.fields = JSON.parse(argv[++i]);
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      default:
        throw new Error(`Unknown argument: ${arg} (use --help for usage)`);
    }
  }

  return args;
}

function printHelp() {
  console.log(`Usage: coupa-helper [options]

  --from <id>         Lower supplier_information id bound (inclusive). Default: 1
  --to <id>           Upper supplier_information id bound (inclusive). Default: 1000
  --batch-size <n>    Records per API call / id-range chunk size. Coupa caps
                       this at 50 regardless of what's requested. Default: 50
  --fields <json>     JSON for the Coupa "fields" query param. Default:
                       ${JSON.stringify(DEFAULT_FIELDS)}
  --output <file>     Write results as JSON to this file instead of stdout
  -h, --help          Show this help

Requires a .env file (see .env.example) with COUPA_INSTANCE, COUPA_ADMIN_ID and
COUPA_ADMIN_PWD (OAuth2 client-credentials for the Coupa admin/integration account).
`);
}

async function main() {
  try {
    process.loadEnvFile();
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }

  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const config = loadCoupaConfig();

  console.error(
    `Fetching supplier_information ${args.from}..${args.to} from ${config.instance} (batch size ${args.batchSize})...`
  );

  const records = await fetchAllSupplierInformation(config, {
    fields: args.fields ?? DEFAULT_FIELDS,
    idFrom: args.from,
    idTo: args.to,
    batchSize: args.batchSize,
    onBatch: (page, range) => {
      console.error(
        `  +${page.length} records (id ${range.batchStart}-${range.batchEnd}, offset ${range.offset})`
      );
    },
  });

  const json = JSON.stringify(records, null, 2);
  if (args.output) {
    await writeFile(args.output, json, 'utf8');
    console.error(`Wrote ${records.length} records to ${args.output}`);
  } else {
    console.log(json);
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exitCode = 1;
});
