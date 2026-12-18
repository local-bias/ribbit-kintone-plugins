#!/usr/bin/env node
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { generateCert } from '../src/cert.mjs';
import { ansi, resolvePath } from '../src/cli-utils.mjs';
import { importPluginConfig } from '../src/config.mjs';
import { isEnv, PLUGIN_CONTENTS_DIRECTORY, PLUGIN_WORKSPACE_DIRECTORY } from '../src/constants.mjs';
import { copyPluginContents, outputManifest } from '../src/manifest.mjs';
import { buildWithRsbuild, getPluginEntryPoints } from '../src/rsbuild.mjs';

const require = createRequire(import.meta.url);
const { version } = require('../package.json');

const HELP_TEXT = `Usage: plugin <command> [options]

Commands:
  build     Build the plugin for production with rsbuild.
  manifest  Generate manifest.json and copy plugin contents.
  genkey    Generate SSL certificate for localhost using node-forge.

Options:
  -V, --version  output the version number
  -h, --help     display help for command
`;

async function runBuild(args) {
  const { values } = parseArgs({
    args,
    strict: true,
    options: {
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    console.log('Usage: plugin build\n');
    return;
  }

  console.group('🍳 Build the plugin for production');
  try {
    await importPluginConfig();
    const outDir = resolvePath(PLUGIN_CONTENTS_DIRECTORY);
    await mkdir(outDir, { recursive: true });
    const entries = getPluginEntryPoints({
      configEntry: resolvePath(join('src', 'config')),
      desktopEntry: resolvePath(join('src', 'desktop')),
    });
    const entryNames = Object.keys(entries);
    if (entryNames.length === 0) {
      throw new Error(
        `No entry points found for plugin. Check ${join('src', 'config')} and ${join('src', 'desktop')} paths.`
      );
    }
    console.log(ansi.gray(`  Entry points: ${entryNames.join(', ')}`));
    await buildWithRsbuild({
      entries,
      outDir,
      minify: true,
      sourcemap: false,
      injectStyles: true,
    });
    console.log('✨ Built desktop.js and config.js');
    console.log('✨ Build success.');
  } finally {
    console.groupEnd();
  }
}

async function runManifest(args) {
  const { values } = parseArgs({
    args,
    strict: true,
    options: {
      env: { type: 'string', short: 'e', default: 'prod' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    console.log('Usage: plugin manifest [-e|--env <dev|prod|standalone>]\n');
    return;
  }

  console.group('🚀 Executing manifest generation');
  try {
    const { env } = values;
    if (!isEnv(env)) {
      throw new Error(`Invalid environment: "${env}". Use one of dev, prod, standalone.`);
    }
    await copyPluginContents();
    console.log('📁 contents copied');
    await outputManifest(env);
    console.log(`📝 manifest.json generated (${env})`);
  } finally {
    console.groupEnd();
  }
}

function runGenkey(args) {
  const { values } = parseArgs({
    args,
    strict: true,
    options: {
      output: { type: 'string', short: 'o', default: PLUGIN_WORKSPACE_DIRECTORY },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    console.log('Usage: plugin genkey [-o|--output <output>]\n');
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
    case 'manifest':
      await runManifest(rest);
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
