// テスト環境にはkintoneランタイムが存在しないため、
// `@/lib/global` (kintone.$PLUGIN_ID / kintone.getLoginUser) をimportするモジュールが
// テストのimport解決時にクラッシュしないよう、最低限のグローバルを用意する。
globalThis.location = { pathname: '/k/1/' } as Location;

globalThis.kintone = {
  ...globalThis.kintone,
  $PLUGIN_ID: globalThis.kintone?.$PLUGIN_ID ?? 'test-plugin-id',
  // `@konomi-app/kintone-utilities`がimport時に`kintone.app.getId()`でモバイル判定を行うため、
  // デスクトップ環境として扱われるよう最低限のappオブジェクトを用意する
  // 一部のモジュールがimport時に`kintone.app.record.get()`で現在のレコードを参照するため、
  // レコード画面以外と同様に`null`を返す最低限のスタブを用意する
  app: globalThis.kintone?.app ?? {
    getId: () => '1',
    record: { get: () => null, set: () => {} },
  },
  getLoginUser:
    globalThis.kintone?.getLoginUser ??
    (() => ({
      code: 'test-user',
      id: 'test-user-id',
      name: 'Test User',
      language: 'ja',
    })),
} as typeof kintone;
