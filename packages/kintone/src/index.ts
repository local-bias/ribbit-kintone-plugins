/**
 * kintone プラグイン開発のためのユーティリティ関数群
 *
 * @packageDocumentation
 */

export type {
  ProxyFetchConfig,
  ProxyFetcher,
  ProxyFetchOptions,
  ProxyFetchResponse,
} from './proxy';
// Proxy utilities
export { createProxyFetcher, proxyFetch } from './proxy';
