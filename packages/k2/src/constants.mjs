import { join } from 'node:path';

export const WORKSPACE_DIRECTORY = '.k2';
export const DEVELOPMENT_DIRECTORY = join(WORKSPACE_DIRECTORY, 'dev');
export const PRODUCTION_DIRECTORY = join(WORKSPACE_DIRECTORY, 'prod');
export const CONFIG_FILE_NAME = 'k2.config.mjs';
export const PLUGIN_CONFIG_FILE_NAME = 'plugin.config.mjs';
export const PLUGIN_WORKSPACE_DIRECTORY = '.plugin';
export const PLUGIN_CONTENTS_DIRECTORY = join(PLUGIN_WORKSPACE_DIRECTORY, 'contents');
export const PLUGIN_DEVELOPMENT_DIRECTORY = join(PLUGIN_WORKSPACE_DIRECTORY, 'dev');
export const DEFAULT_PORT = 32767;

export const ENTRY_POINT_FILE_NAMES = [
  'index.ts',
  'index.tsx',
  'index.js',
  'index.jsx',
  'index.mjs',
];

export const ENVS = ['dev', 'prod', 'standalone'];

export const isEnv = (env) => typeof env === 'string' && ENVS.includes(env);
