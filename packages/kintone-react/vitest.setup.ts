process.env.TZ = 'Asia/Tokyo';

const globalRecord = globalThis as Record<string, unknown>;

if (typeof globalRecord.kintone === 'undefined') {
  globalRecord.kintone = {
    getLoginUser: () => ({
      id: '1',
      code: 'test-user',
      name: 'Test User',
      language: 'ja',
    }),
    app: {
      getId: () => 1,
    },
    mobile: {
      app: {
        getId: () => null,
      },
    },
  };
}
