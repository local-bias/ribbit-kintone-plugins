import styled from '@emotion/styled';
import { isMobile } from '@konomi-app/kintone-utilities';
import CloseIcon from '@mui/icons-material/Close';
import { CircularProgress, Drawer, IconButton } from '@mui/material';
import { toast } from '@repo/ui/web-components';
import { useAtomValue, useSetAtom } from 'jotai';
import { type FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDiscardGuard } from '@/desktop/components/ui/discard-confirm-dialog';
import {
  createBaseRecordNumberAtom,
  handleIframeCreateCloseAtom,
  handleIframeCreateOpenAtom,
  iframeCreateOpenAtom,
} from '@/desktop/states/create-mode';
import { PluginErrorBoundary } from '@/lib/components/error-boundary';
import { t } from '@/lib/i18n';

const Layout = styled.div`
  width: 80dvw;
  max-width: 80dvw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: #fff;
  @media (max-width: 600px) {
    width: 100vw;
    max-width: 100vw;
  }
`;

const Header = styled.div`
  z-index: 10;
  padding: 16px 32px;
  background-color: #fff;
  border-bottom: 1px solid #ddd;
  flex-shrink: 0;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  @media (max-width: 600px) {
    padding: 8px 16px;
  }
`;

const HeaderTitle = styled.span`
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const Body = styled.div`
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
`;

const Frame = styled.iframe`
  width: 100%;
  height: 100%;
  border: 0;
  display: block;
`;

const LoadingOverlay = styled.div<{ visible: boolean }>`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  background-color: rgba(255, 255, 255, 0.95);
  z-index: 1;
  pointer-events: ${(props) => (props.visible ? 'auto' : 'none')};
  opacity: ${(props) => (props.visible ? 1 : 0)};
  transition: opacity 0.2s ease;
`;

/**
 * 新規レコード追加用のiframe URLを構築する。
 *
 * - 通常の新規追加: `/k/{appId}/edit`
 * - 連続登録（既存レコードの値を初期値とする場合）: `/k/{appId}/edit?record={baseRecordNumber}`
 */
const buildCreateUrl = (baseRecordNumber: string | null): string => {
  const pathname = location.pathname.replace(/\/+$/, '');
  // /k/{appId}/show 等で表示中の場合もある想定で、末尾の /show を取り除く
  const basePath = pathname.endsWith('/show') ? pathname.slice(0, -'/show'.length) : pathname;
  const editPath = `${basePath}/edit`;
  if (baseRecordNumber) {
    const params = new URLSearchParams();
    params.set('record', baseRecordNumber);
    return `${editPath}?${params.toString()}`;
  }
  return editPath;
};

type UrlClassification = { kind: 'edit' } | { kind: 'saved'; recordId: string } | { kind: 'other' };

const CANCEL_BUTTON_SELECTOR = [
  '.gaia-ui-actionmenu-cancel',
  '.gaia-argoui-app-edit-buttoncancel',
  '.gaia-mobile-v2-app-record-cancel',
  '[data-action="cancel"]',
].join(',');
const CANCEL_EVENT_TYPES = ['pointerdown', 'mousedown', 'click', 'keydown'] as const;

const hasClosest = (value: unknown): value is Pick<Element, 'closest'> => {
  return (
    typeof value === 'object' &&
    value !== null &&
    'closest' in value &&
    typeof (value as { closest?: unknown }).closest === 'function'
  );
};

const getElementLikeTarget = (target: EventTarget | null): Pick<Element, 'closest'> | null => {
  if (hasClosest(target)) {
    return target;
  }

  const parentElement =
    typeof target === 'object' && target !== null && 'parentElement' in target
      ? target.parentElement
      : null;
  if (hasClosest(parentElement)) {
    return parentElement;
  }

  return null;
};

const hasKeyboardKey = (event: Event): event is Event & Pick<KeyboardEvent, 'key'> => {
  return 'key' in event && typeof event.key === 'string';
};

const isCancelClickTarget = (target: EventTarget | null): boolean => {
  const element = getElementLikeTarget(target);
  if (!element) {
    return false;
  }

  if (element.closest(CANCEL_BUTTON_SELECTOR)) {
    return true;
  }

  const buttonLike = element.closest('button, a, [role="button"]');
  if (!buttonLike) {
    return false;
  }

  const text = (buttonLike.textContent ?? '').trim();
  return text === 'キャンセル' || text === 'Cancel';
};

const isCancelActivationEvent = (event: Event): boolean => {
  if (!isCancelClickTarget(event.target)) {
    return false;
  }

  if (event.type !== 'keydown') {
    return true;
  }

  return hasKeyboardKey(event) && (event.key === 'Enter' || event.key === ' ');
};

const consumeIframeCancelClick = (event: Event): void => {
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
};

/**
 * iframe内のURLが、編集画面 / 保存後の詳細画面 / その他 のいずれであるかを判定する。
 */
const classifyIframeUrl = (rawUrl: string): UrlClassification => {
  try {
    const parsed = new URL(rawUrl, location.origin);
    if (parsed.pathname.endsWith('/edit')) {
      return { kind: 'edit' };
    }
    if (parsed.pathname.endsWith('/show')) {
      // PC版はhash、モバイル版はsearchで record パラメータが付与される
      const hash = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash;
      const hashParams = hash ? new URLSearchParams(hash) : null;
      const fromHash = hashParams?.get('record') ?? null;
      const fromSearch = parsed.searchParams.get('record');
      const recordId = (isMobile() ? (fromSearch ?? fromHash) : (fromHash ?? fromSearch)) ?? null;
      if (recordId) {
        return { kind: 'saved', recordId };
      }
    }
    return { kind: 'other' };
  } catch {
    return { kind: 'other' };
  }
};

const IframeCreateComponent: FC<{ baseRecordNumber: string | null }> = ({ baseRecordNumber }) => {
  const onClose = useSetAtom(handleIframeCreateCloseAtom);
  const onOpen = useSetAtom(handleIframeCreateOpenAtom);
  const [loading, setLoading] = useState(true);
  const hasLoadedOnceRef = useRef(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastHrefRef = useRef<string | null>(null);
  const closedRef = useRef(false);

  const src = useMemo(() => buildCreateUrl(baseRecordNumber), [baseRecordNumber]);

  const getIframeHref = useCallback((): string | null => {
    const iframe = iframeRef.current;
    if (!iframe) return null;
    try {
      return iframe.contentWindow?.location.href ?? null;
    } catch {
      return null;
    }
  }, []);

  const showCreatedToast = useCallback(
    (createdRecordId: string) => {
      // アクションを押すとトーストは閉じる
      toast.success(t('desktop.app.toast.recordCreated'), {
        action: {
          label: t('desktop.app.toast.continuousCreate'),
          onClick: () => onOpen(createdRecordId),
        },
      });
    },
    [onOpen]
  );

  const handleClose = useCallback(
    async (newRecordId: string | null) => {
      if (closedRef.current) return;
      closedRef.current = true;
      const reflectedRecordId = await onClose({ newRecordId });
      if (reflectedRecordId) {
        showCreatedToast(reflectedRecordId);
      }
    },
    [onClose, showCreatedToast]
  );

  const checkUrlChange = useCallback(() => {
    if (closedRef.current) return;
    const currentHref = getIframeHref();
    if (!currentHref) return;
    if (!hasLoadedOnceRef.current) return;
    const classification = classifyIframeUrl(currentHref);
    if (classification.kind === 'saved') {
      void handleClose(classification.recordId);
    } else if (classification.kind === 'other') {
      // 一覧へ戻る等、編集画面でも詳細画面でもないURLに遷移したらキャンセル扱いで閉じる
      void handleClose(null);
    }
  }, [getIframeHref, handleClose]);

  const handleLoad = useCallback(() => {
    const currentHref = getIframeHref();
    lastHrefRef.current = currentHref;

    if (!hasLoadedOnceRef.current) {
      hasLoadedOnceRef.current = true;
      setLoading(false);
      return;
    }

    if (!currentHref) return;
    const classification = classifyIframeUrl(currentHref);
    if (classification.kind === 'saved') {
      void handleClose(classification.recordId);
    } else if (classification.kind === 'other') {
      void handleClose(null);
    }
  }, [getIframeHref, handleClose]);

  // kintoneはSPAでpushState/replaceStateで遷移するため、loadイベントだけでは検出できない。
  // hashchange/popstate と定期ポーリングを併用してURL変化を監視する。
  // また、新規追加画面の「キャンセル」は history.back() を呼ぶため、操作イベントを先に消費して
  // iframe外の一覧側の履歴へ戻り処理が波及しないようにする。
  useEffect(() => {
    closedRef.current = false;
    hasLoadedOnceRef.current = false;
    lastHrefRef.current = null;

    let popStateWindow: Window | null = null;
    let iframeDocument: Document | null = null;
    const onUrlEvent = () => checkUrlChange();

    const onIframeCancelEvent = (event: Event) => {
      if (closedRef.current) return;
      if (!isCancelActivationEvent(event)) {
        return;
      }

      consumeIframeCancelClick(event);
      void handleClose(null);
    };

    const addCancelEventListeners = (win: Window) => {
      for (const eventType of CANCEL_EVENT_TYPES) {
        win.addEventListener(eventType, onIframeCancelEvent, true);
      }
    };

    const removeCancelEventListeners = (win: Window | null) => {
      if (win) {
        try {
          for (const eventType of CANCEL_EVENT_TYPES) {
            win.removeEventListener(eventType, onIframeCancelEvent, true);
          }
        } catch {
          /* noop */
        }
      }
    };

    const tryAttachListeners = () => {
      const iframe = iframeRef.current;
      const win = iframe?.contentWindow ?? null;
      const doc = iframe?.contentDocument ?? null;
      if (!win || !doc) return false;
      try {
        win.addEventListener('hashchange', onUrlEvent);
        win.addEventListener('popstate', onUrlEvent);
        addCancelEventListeners(win);
        popStateWindow = win;
        iframeDocument = doc;
        return true;
      } catch {
        return false;
      }
    };

    tryAttachListeners();
    const attachInterval = window.setInterval(() => {
      const currentWin = iframeRef.current?.contentWindow ?? null;
      const currentDoc = iframeRef.current?.contentDocument ?? null;
      if (popStateWindow !== currentWin || iframeDocument !== currentDoc) {
        removeCancelEventListeners(popStateWindow);
        if (popStateWindow) {
          try {
            popStateWindow.removeEventListener('hashchange', onUrlEvent);
            popStateWindow.removeEventListener('popstate', onUrlEvent);
          } catch {
            /* noop */
          }
          popStateWindow = null;
        }
        iframeDocument = null;
        tryAttachListeners();
      }
    }, 1000);

    const pollInterval = window.setInterval(() => {
      const currentHref = getIframeHref();
      if (currentHref && currentHref !== lastHrefRef.current) {
        lastHrefRef.current = currentHref;
        checkUrlChange();
      }
    }, 500);

    return () => {
      window.clearInterval(attachInterval);
      window.clearInterval(pollInterval);
      removeCancelEventListeners(popStateWindow);
      if (popStateWindow) {
        try {
          popStateWindow.removeEventListener('hashchange', onUrlEvent);
          popStateWindow.removeEventListener('popstate', onUrlEvent);
        } catch {
          /* noop */
        }
      }
    };
  }, [checkUrlChange, getIframeHref, handleClose]);

  return (
    <Layout>
      <Header>
        <HeaderTitle>{t('desktop.app.iframeCreator.title')}</HeaderTitle>
        <IconButton
          aria-label={t('desktop.app.iframeEditor.close')}
          title={t('desktop.app.iframeEditor.close')}
          onClick={() => void handleClose(null)}
          size='small'
        >
          <CloseIcon fontSize='small' />
        </IconButton>
      </Header>
      <Body>
        <Frame ref={iframeRef} src={src} onLoad={handleLoad} title='record-creator' />
        <LoadingOverlay visible={loading}>
          <CircularProgress size={32} />
          <div>{t('desktop.app.iframeEditor.loading')}</div>
        </LoadingOverlay>
      </Body>
    </Layout>
  );
};

export default function IframeCreate() {
  const open = useAtomValue(iframeCreateOpenAtom);
  const baseRecordNumber = useAtomValue(createBaseRecordNumberAtom);
  const onClose = useSetAtom(handleIframeCreateCloseAtom);
  // iframe 内の入力状態は取得できないため、背景クリック・Esc で閉じる場合は常に確認する
  const { requestClose, confirmDialog } = useDiscardGuard({
    open,
    onClose: () => void onClose({}),
    shouldConfirm: () => true,
  });

  return (
    <Drawer anchor='right' open={open} onClose={requestClose} keepMounted={false}>
      <PluginErrorBoundary>
        {open && (
          // baseRecordNumber が変わるたびに再マウントしてiframeを作り直す（連続登録対応）
          <IframeCreateComponent
            key={baseRecordNumber ?? '__new__'}
            baseRecordNumber={baseRecordNumber}
          />
        )}
      </PluginErrorBoundary>
      {confirmDialog}
    </Drawer>
  );
}
