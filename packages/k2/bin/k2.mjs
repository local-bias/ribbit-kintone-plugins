#!/usr/bin/env node
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { generateCert } from '../src/cert.mjs';
import { ansi, resolvePath } from '../src/cli-utils.mjs';
import { loadK2Config } from '../src/config.mjs';
import {
  CONFIG_FILE_NAME,
  DEFAULT_PORT,
  DEVELOPMENT_DIRECTORY,
  PRODUCTION_DIRECTORY,
  WORKSPACE_DIRECTORY,
} from '../src/constants.mjs';
import { buildWithRsbuild, getAppEntryPoints, startDevServer } from '../src/rsbuild.mjs';

const require = createRequire(import.meta.url);
const { version } = require('../package.json');

const HELP_TEXT = `Usage: k2 <command> [options]

Commands:
  build    Build the project for production with rsbuild.
  dev      Start development server with rsbuild.
  genkey   Generate SSL certificate for localhost using node-forge.

Options:
  -V, --version  output the version number
  -h, --help     display help for command
`;

async function runBuild(args) {
  const { values } = parseArgs({
    args,
    strict: true,
    options: {
      outdir: { type: 'string', short: 'o', default: PRODUCTION_DIRECTORY },
      input: { type: 'string', short: 'i', default: join('src', 'apps') },
      config: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    console.log(
      `Usage: k2 build [-o|--outdir <outdir>] [-i|--input <input>] [--config <config>]\n`
    );
    return;
  }

  console.group('🍳 Build the project for production');
  try {
    const outDir = resolvePath(values.outdir);
    const entries = getAppEntryPoints(resolvePath(values.input));
    const entryNames = Object.keys(entries);
    if (entryNames.length === 0) {
      throw new Error(`No entry points found in ${values.input}`);
    }
    console.log(ansi.gray(`  Entry points: ${entryNames.join(', ')}`));
    await loadK2Config(values.config);
    await buildWithRsbuild({ entries, outDir, minify: true, sourcemap: false, injectStyles: true });
    console.log('✨ Build success.');
  } finally {
    console.groupEnd();
  }
}

async function runDev(args) {
  const { values } = parseArgs({
    args,
    strict: true,
    options: {
      input: { type: 'string', short: 'i', default: join('src', 'apps') },
      outdir: { type: 'string', short: 'o', default: DEVELOPMENT_DIRECTORY },
      certdir: { type: 'string', short: 'c', default: WORKSPACE_DIRECTORY },
      config: { type: 'string' },
      port: { type: 'string', short: 'p' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    console.log(
      `Usage: k2 dev [-i|--input <input>] [-o|--outdir <outdir>] [-c|--certdir <certdir>] [--config <config>] [-p|--port <port>]\n`
    );
    return;
  }

  console.group('🍳 Start development server');
  try {
    console.log(`📂 Output directory: ${values.outdir}`);
    console.log(`🔑 Certificate directory: ${values.certdir}`);
    const k2Config = await loadK2Config(values.config);
    if (!k2Config) {
      console.log(`⚙ ${CONFIG_FILE_NAME} not found. use default settings.`);
    }
    const rawPort = values.port ?? k2Config?.server?.port ?? DEFAULT_PORT;
    const port =
      typeof rawPort === 'string' && rawPort.trim() === '' ? Number.NaN : Number(rawPort);
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
      throw new Error(
        `Invalid port number: "${rawPort}". Expected an integer between 0 and 65535.`
      );
    }
    const outputDir = resolvePath(values.outdir);
    const entries = getAppEntryPoints(resolvePath(values.input));
    const entryNames = Object.keys(entries);
    if (entryNames.length === 0) {
      throw new Error(`No entry points found in ${values.input}`);
    }
    console.log(ansi.gray(`  Entry points: ${entryNames.join(', ')}`));
    await startDevServer({
      entries,
      outDir: outputDir,
      certDir: resolvePath(values.certdir),
      port,
      title: 'Development server ready!',
    });
  } finally {
    console.groupEnd();
  }
}

function runGenkey(args) {
  const { values } = parseArgs({
    args,
    strict: true,
    options: {
      output: { type: 'string', short: 'o', default: WORKSPACE_DIRECTORY },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    console.log(`Usage: k2 genkey [-o|--output <output>]\n`);
    return;
  }

  console.group('🍳 Generate SSL certificate for localhost');
  try {
    generateCert(values.output);
    console.log(`🔑 Certificate generated. Output to ${values.output}`);
  } finally {
    console.groupEnd();
  }
}

async function main() {
  const [subcommand, ...rest] = process.argv.slice(2);
  if (!subcommand || subcommand === '-h' || subcommand === '--help') {
    console.log(HELP_TEXT);
    return;
  }
  if (subcommand === '-V' || subcommand === '--version') {
    console.log(version);
    return;
  }

  switch (subcommand) {
    case 'build':
      await runBuild(rest);
      return;
    case 'dev':
      await runDev(rest);
      return;
    case 'genkey':
      runGenkey(rest);
      return;
    default:
      console.error(`Unknown command: ${subcommand}\n\n${HELP_TEXT}`);
      process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
