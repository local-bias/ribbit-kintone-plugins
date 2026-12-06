import { useAtomValue } from 'jotai';
import { type PropsWithChildren, useDeferredValue } from 'react';
import { errorAtom, viewTypeAtom } from '@/desktop/states/plugin';
import { awaitingSearchReasonAtom, isOriginalTableShownAtom } from '@/desktop/states/records';
import TableView from '../table';
import { IndexTooltipVisibilityContext } from '../table/header-tooltip';
import CardView from '../view-card';
import EmptyStateView from './empty';
import ErrorNofitication from './error';
import SearchPromptView from './search-prompt';

function ErrorGuard({ children }: PropsWithChildren) {
  const error = useAtomValue(errorAtom);
  if (error) {
    return <ErrorNofitication />;
  }
  return children;
}

/**
 * 絞り込みの結果が0件のとき、一覧の代わりに空の状態を表示する
 *
 * 一覧は破棄せずに隠すだけにする。検索語の打ち間違いなどで0件を経由するたびに、
 * 表のヘッダー・列幅の計算などを作り直さないため
 * (列固定のオフセットは ResizeObserver で計測しているため、表示し直したときに計測し直される)
 *
 * 表の行は useDeferredValue で遅れて描画されるため、切り替えも同じく遅らせる。
 * 遅らせないと、0件から戻ったときに行の描画が終わるまで見出しだけの表が見える
 * (カード表示は遅らせずに描画するため、0件になったときに一瞬だけ空白になる)
 *
 * 「検索条件が入力されるまでレコードを表示しない」設定で検索条件が未入力の場合は、
 * レコードの取得中であっても、0件の表示ではなく検索を促す表示にする
 */
function EmptyGuard({ children }: PropsWithChildren) {
  const awaitingSearchReason = useDeferredValue(useAtomValue(awaitingSearchReasonAtom));
  const isOriginalTableShown = useDeferredValue(useAtomValue(isOriginalTableShownAtom));
  const isAwaitingSearch = awaitingSearchReason !== null;
  const isContentShown = !isAwaitingSearch && isOriginalTableShown;
  return (
    <>
      {isAwaitingSearch && <SearchPromptView reason={awaitingSearchReason} />}
      {!isAwaitingSearch && !isOriginalTableShown && <EmptyStateView />}
      <div style={{ display: isContentShown ? 'contents' : 'none' }}>
        <IndexTooltipVisibilityContext value={isContentShown}>
          {children}
        </IndexTooltipVisibilityContext>
      </div>
    </>
  );
}

function ViewTypeSwitcher() {
  const viewType = useAtomValue(viewTypeAtom);
  if (viewType === 'card') {
    return <CardView />;
  }
  return <TableView />;
}

export default function View() {
  return (
    <ErrorGuard>
      <EmptyGuard>
        <ViewTypeSwitcher />
      </EmptyGuard>
    </ErrorGuard>
  );
}
