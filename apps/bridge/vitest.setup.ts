/**
 * 日付オフセットの計算はローカルタイムゾーンの影響を受けるため、
 * テストの実行環境に依存しないよう JST に固定する。
 */
process.env.TZ = 'Asia/Tokyo';

/**
 * kintone グローバルのスタブ
 *
 * `@/lib/global` がモジュール読み込み時に kintone API を参照するため、
 * テストファイルの import より前に定義する。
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
  plugin: {
    app: {
      // 設定が保存されていない状態を再現する
      getConfig: () => ({}),
    },
  },
};
