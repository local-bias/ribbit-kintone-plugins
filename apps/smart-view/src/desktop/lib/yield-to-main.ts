/**
 * メインスレッドを一度空け、入力や描画の処理を先に行わせる
 *
 * MessageChannel のタスクとして再開する。
 * - `scheduler.yield()` は、再開を同じ優先度の他のタスクより先に行う。そのため、React が
 *   MessageChannel で予約した描画が、塊の変換がすべて終わるまで後回しになり得る。
 *   MessageChannel のタスクは予約した順に実行されるため、先に予約された描画を妨げない
 * - `setTimeout(0)` は、非表示のタブで約1秒間隔まで間引かれる
 */
export const yieldToMain = (): Promise<void> => {
  if (typeof MessageChannel === 'undefined') {
    return new Promise((resolve) => setTimeout(resolve, 0));
  }
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(null);
  });
};
