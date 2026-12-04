import type { PluginCondition } from '@/schema/plugin-config';
import { SECRET_PROXY_GLOBAL_NAME } from './secret-proxy-api';
import { normalizeUrlPrefix } from './url-matcher';

/**
 * 設定画面でプレビュー・コピーするための JavaScript カスタマイズ呼び出しサンプルを生成する。
 * シークレットの値は一切含まれず、識別子・URL は JSON.stringify で安全にエスケープされる。
 */
export function buildUsageSnippet(condition: PluginCondition): string {
  const profileKey = condition.profileKey.trim() || 'my-api';
  const primaryMethod = condition.methods[0] ?? 'GET';
  let sampleUrl = 'https://api.example.com/v1/resource';
  try {
    sampleUrl = normalizeUrlPrefix(condition.urlPrefix);
  } catch {
    // 入力途中はプレースホルダー URL を使用する
  }

  const profileKeyLiteral = JSON.stringify(profileKey);
  const sampleUrlLiteral = JSON.stringify(sampleUrl);
  const methodLiteral = JSON.stringify(primaryMethod);

  const hasBody = primaryMethod === 'POST' || primaryMethod === 'PUT';
  const requestOptionsLines = [
    `  method: ${methodLiteral},`,
    `  // path: '/endpoint',`,
    ...(hasBody ? [`  body: { message: 'hello' },`] : []),
  ];

  const fetchInitLines = hasBody
    ? [
        `  method: ${methodLiteral},`,
        `  headers: { 'Content-Type': 'application/json' },`,
        `  body: JSON.stringify({ message: 'hello' }),`,
      ]
    : [`  method: ${methodLiteral},`];

  return [
    `// 1. プロファイルキーで呼び出す（推奨）`,
    `const response = await window.${SECRET_PROXY_GLOBAL_NAME}.request(${profileKeyLiteral}, {`,
    ...requestOptionsLines,
    `});`,
    `const data = await response.json();`,
    ``,
    `// 2. Fetch API 互換で URL を指定して呼び出す`,
    `const response2 = await window.${SECRET_PROXY_GLOBAL_NAME}.fetch(${sampleUrlLiteral}, {`,
    ...fetchInitLines,
    `});`,
  ].join('\n');
}
