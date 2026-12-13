import { type ReactNode, useCallback, useRef, useState } from 'react';
import { Loader } from '../skeleton';
import { Dialog } from './dialog';

export interface IframeDialogProps {
  open: boolean;
  /** ダイアログ見出し */
  title: ReactNode;
  /** iframe に読み込む URL */
  src: string;
  /** iframe のアクセシブル名（省略時は title の文字列または空文字） */
  iframeTitle?: string;
  /** 読み込み中の表示テキスト */
  loadingText?: string;
  /** 閉じるボタンのアクセシブル名 */
  closeLabel?: string;
  /** 同一オリジンからの `postMessage({ type })` を受信したときに自動で閉じるイベント種別 */
  closeMessageTypes?: readonly string[];
  onClose: () => void;
}

/**
 * 同一オリジンの画面をモーダル内の iframe で表示するダイアログ。
 *
 * - HTML 標準 `<dialog>` の Top Layer で描画するため、Shadow Root 内からそのまま最前面に表示される。
 * - `closeMessageTypes` に一致する同一オリジン `postMessage` を受信すると自動で `onClose` を呼ぶ。
 */
export function IframeDialog({
  open,
  title,
  src,
  iframeTitle,
  loadingText = '読み込み中...',
  closeLabel = '閉じる',
  closeMessageTypes,
  onClose,
}: IframeDialogProps) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const closeTypesKey = closeMessageTypes?.join('\0') ?? '';

  const handleClose = useCallback(() => {
    setLoadedSrc(null);
    onCloseRef.current();
  }, []);

  // React 19 ref cleanup で postMessage リスナーとローディング状態をダイアログの開閉に同期させる（useEffect 不使用）
  const messageListenerRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) {
        return;
      }
      if (!closeTypesKey) {
        return () => {
          setLoadedSrc(null);
        };
      }
      const allowedTypes = new Set(closeTypesKey.split('\0'));
      let handled = false;
      const handleMessage = (event: MessageEvent) => {
        if (handled || event.origin !== window.location.origin) {
          return;
        }
        const expectedWindow = iframeRef.current?.contentWindow;
        if (event.source !== null && expectedWindow && event.source !== expectedWindow) {
          return;
        }
        const messageType =
          typeof event.data === 'object' && event.data !== null
            ? (event.data as { type?: unknown }).type
            : undefined;
        if (typeof messageType === 'string' && allowedTypes.has(messageType)) {
          handled = true;
          setLoadedSrc(null);
          onCloseRef.current();
        }
      };

      window.addEventListener('message', handleMessage);
      return () => {
        window.removeEventListener('message', handleMessage);
        setLoadedSrc(null);
      };
    },
    [closeTypesKey]
  );

  const isLoading = open && Boolean(src) && loadedSrc !== src;
  const resolvedIframeTitle = iframeTitle ?? (typeof title === 'string' ? title : 'embedded-view');

  return (
    <Dialog.Root open={open} onClose={handleClose} size='xl'>
      <Dialog.Header closeLabel={closeLabel}>
        <Dialog.Title>{title}</Dialog.Title>
      </Dialog.Header>
      <div ref={messageListenerRef} className='relative min-h-0 flex-1 overflow-hidden bg-surface'>
        {open && src && (
          <iframe
            ref={iframeRef}
            title={resolvedIframeTitle}
            src={src}
            onLoad={() => setLoadedSrc(src)}
            className='block size-full border-0'
          />
        )}
        {isLoading && (
          <div className='absolute inset-0 flex items-center justify-center bg-surface/85'>
            <Loader label={loadingText} />
          </div>
        )}
      </div>
    </Dialog.Root>
  );
}
