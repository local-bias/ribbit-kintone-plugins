/**
 * kintone クエリの文字列リテラルに値を埋め込む際のエスケープを行います。
 *
 * kintone クエリでは値に含まれる `\` と `"` をエスケープする必要があります。
 * `\` のエスケープによって `"` のエスケープが二重に処理されないよう、`\` を先に置換します。
 *
 * @see https://cybozu.dev/ja/kintone/docs/overview/query/
 */
export function escapeQueryValue(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
}
