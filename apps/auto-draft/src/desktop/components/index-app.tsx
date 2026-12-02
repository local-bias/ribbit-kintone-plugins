import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import DraftListModal from './draft-list-modal';
import IndexBadge from './index-badge';

/** 一覧画面ヘッダー領域にマウントする下書き件数バッジ */
export function IndexBadgeApp() {
  return (
    <Provider store={store}>
      <IndexBadge />
    </Provider>
  );
}

/** document.body 直下にマウントする一覧画面用の下書き管理モーダル */
export function IndexModalApp() {
  return (
    <Provider store={store}>
      <DraftListModal />
    </Provider>
  );
}
