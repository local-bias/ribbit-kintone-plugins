/**
 * 日付・日時の絞り込みはローカルタイムゾーン基準で判定するため、
 * テストの実行環境に依存しないよう JST に固定する。
 * Node は実行中の `process.env.TZ` 変更を次回の Date 生成時に反映する。
 */
process.env.TZ = 'Asia/Tokyo';

/**
 * kintone グローバルのスタブ
 *
 * `@/lib/global` や `@/desktop/states/cybozu` がモジュール読み込み時に
 * kintone API を参照するため、テストファイルの import より前に定義する。
 */
(globalThis as Record<string, unknown>).kintone = {
  $PLUGIN_ID: 'test-plugin-id',
  getLoginUser: () => ({ id: '1', code: 'test-user', language: 'ja' }),
  app: {
    getId: () => 1,
    getQueryCondition: () => '',
    getQuery: () => '',
  },
  mobile: {
    app: {
      getId: () => 1,
    },
  },
};
