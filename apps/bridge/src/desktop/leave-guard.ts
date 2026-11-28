/**
 * 処理の実行中だけ、ページを離れる操作(タブを閉じる・再読み込み・画面遷移)を確認させます
 *
 * 連携先アプリへの書き込み中にページを離れると、送信済みの分だけが反映された状態で
 * 処理が止まってしまうため、書き込みを行う処理を包んで使用します。
 * 呼び出しごとに別のハンドラーを登録するため、重なって実行されても互いのガードを外しません。
 */
export const withLeaveGuard = async <T>(task: () => Promise<T>): Promise<T> => {
  const preventLeave = (event: BeforeUnloadEvent): void => {
    event.preventDefault();
    // 古いブラウザでは returnValue の設定が必要
    event.returnValue = '';
  };

  window.addEventListener('beforeunload', preventLeave);
  try {
    return await task();
  } finally {
    window.removeEventListener('beforeunload', preventLeave);
  }
};
