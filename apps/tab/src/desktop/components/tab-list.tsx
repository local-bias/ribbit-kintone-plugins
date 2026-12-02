import { clsx } from 'clsx';
import { useAtomValue, useSetAtom } from 'jotai';
import { type KeyboardEvent, Suspense, useRef, useState } from 'react';
import { t } from '@/lib/i18n';
import { buildTabShareUrl } from '@/lib/selected-tab';
import {
  conditionIdsWithMissingRequiredAtom,
  selectedTabIndexAtom,
  tabWidthAtom,
  visiblePluginConditionsAtom,
} from '../public-state';
import { handleTabChangeAtom } from '../states/tab';
import { DesktopErrorBoundary } from './error-boundary';

/** コピー完了アイコンを表示し続ける時間(ms) */
const COPY_FEEDBACK_DURATION_MS = 1500;

/** WAI-ARIAのタブパターンに沿ったキー操作(縦方向) */
const resolveNextIndex = (key: string, current: number, length: number): number | null => {
  switch (key) {
    case 'ArrowDown':
      return (current + 1) % length;
    case 'ArrowUp':
      return (current - 1 + length) % length;
    case 'Home':
      return 0;
    case 'End':
      return length - 1;
    default:
      return null;
  }
};

/** バンドルサイズを小さく保つため、リンク・チェックの最小SVGをインラインで定義します */
function LinkIcon() {
  return (
    <svg
      width='14'
      height='14'
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      strokeWidth='2'
      strokeLinecap='round'
      strokeLinejoin='round'
      aria-hidden='true'
    >
      <path d='M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71' />
      <path d='M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71' />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width='14'
      height='14'
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      strokeWidth='2.5'
      strokeLinecap='round'
      strokeLinejoin='round'
      aria-hidden='true'
    >
      <polyline points='20 6 9 17 4 12' />
    </svg>
  );
}

const MissingRequiredBadge = ({ conditionId }: { conditionId: string }) => {
  const missingRequiredIds = useAtomValue(conditionIdsWithMissingRequiredAtom);
  if (!missingRequiredIds.has(conditionId)) {
    return null;
  }
  return (
    <span
      className='ribbit-tab__badge'
      role='img'
      aria-label={t('desktop.tab.missingRequired')}
      title={t('desktop.tab.missingRequired')}
    />
  );
};

/**
 * レコード画面の左側に固定表示される、垂直方向のタブです
 *
 * スタイルは`src/styles/desktop.css`にレイヤー外(unlayered)で定義しています。
 * kintone標準のCSSに打ち消されないための措置で、詳細はそちらのコメントを参照してください。
 * このコンポーネントではTailwindのユーティリティクラスを使用しません。
 *
 * 幅だけは共通設定から与えられるため、インラインスタイルで指定しています
 * (インラインスタイルはkintone側のCSSに影響されません)。
 */
export default function TabList() {
  const conditions = useAtomValue(visiblePluginConditionsAtom);
  const selectedIndex = useAtomValue(selectedTabIndexAtom);
  const tabWidth = useAtomValue(tabWidthAtom);
  const setSelectedTab = useSetAtom(handleTabChangeAtom);
  const listRef = useRef<HTMLDivElement>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // タブの切り替えはレコード画面の更新を伴う非同期処理のため、
  // 失敗しても未処理の例外にならないようここで受け止めます
  const onTabChange = (index: number) => {
    setSelectedTab(index).catch((error: unknown) => {
      console.error(`[plugin] ${t('desktop.error.render')}`, error);
    });
  };

  const onCopyLink = (conditionId: string, tabName: string) => {
    const href = globalThis.location?.href;
    if (!href || !navigator.clipboard?.writeText) {
      return;
    }
    const url = buildTabShareUrl(href, tabName);
    navigator.clipboard
      .writeText(url)
      .then(() => {
        setCopiedId(conditionId);
        if (copyTimerRef.current !== null) {
          clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = setTimeout(() => {
          setCopiedId((current) => (current === conditionId ? null : current));
          copyTimerRef.current = null;
        }, COPY_FEEDBACK_DURATION_MS);
      })
      .catch(() => {
        // クリップボード権限が無い環境では無視する
      });
  };

  if (conditions.length === 0) {
    return null;
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.target instanceof HTMLElement) || event.target.getAttribute('role') !== 'tab') {
      return;
    }
    const nextIndex = resolveNextIndex(event.key, selectedIndex, conditions.length);
    if (nextIndex === null) {
      return;
    }
    event.preventDefault();
    onTabChange(nextIndex);
    listRef.current?.querySelectorAll<HTMLButtonElement>('.ribbit-tab__item')[nextIndex]?.focus();
  };

  return (
    <div className='ribbit-tab__sticky' style={{ width: tabWidth }}>
      <div
        ref={listRef}
        role='tablist'
        aria-orientation='vertical'
        className='ribbit-tab__list'
        onKeyDown={onKeyDown}
      >
        {conditions.map((condition, index) => {
          const selected = index === selectedIndex;
          const copied = copiedId === condition.id;
          const copyLabel = copied ? t('desktop.tab.copiedLink') : t('desktop.tab.copyLink');
          return (
            <div
              key={condition.id}
              className={clsx('ribbit-tab__row', {
                'ribbit-tab__row--selected': selected,
              })}
            >
              <button
                type='button'
                role='tab'
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => onTabChange(index)}
                className={clsx('ribbit-tab__item', {
                  'ribbit-tab__item--selected': selected,
                })}
              >
                <span className='ribbit-tab__label'>{condition.tabName}</span>
                {/*
                  印は補助的な情報のため、タブ本体を巻き込まないよう境界を印だけに限定する
                  (取得中は`Suspense`で、取得に失敗した場合はエラー境界で、印だけが消える)
                */}
                <DesktopErrorBoundary>
                  <Suspense fallback={null}>
                    <MissingRequiredBadge conditionId={condition.id} />
                  </Suspense>
                </DesktopErrorBoundary>
              </button>
              <button
                type='button'
                tabIndex={selected ? 0 : -1}
                className={clsx('ribbit-tab__copy', {
                  'ribbit-tab__copy--copied': copied,
                })}
                aria-label={copyLabel}
                title={copyLabel}
                onClick={() => onCopyLink(condition.id, condition.tabName)}
              >
                {copied ? <CheckIcon /> : <LinkIcon />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
