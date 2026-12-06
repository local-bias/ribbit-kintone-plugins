export type DownloadBlobOptions = {
  /**
   * `true` の場合、HTML/SVG 等が同一オリジン上で実行されないよう
   * MIME タイプを `application/octet-stream` に固定してダウンロードします。
   */
  forceOctetStream?: boolean;
  /** オブジェクト URL を破棄するまでの遅延ミリ秒（既定: 1000） */
  revokeDelayMs?: number;
};

/**
 * Blob を指定ファイル名でブラウザダウンロードさせます。
 * ダウンロード開始前に URL が破棄されないよう、既定で遅延して `URL.revokeObjectURL` を呼び出します。
 */
export function downloadBlob(blob: Blob, filename: string, options?: DownloadBlobOptions): void {
  const { forceOctetStream = false, revokeDelayMs = 1000 } = options ?? {};
  const targetBlob = forceOctetStream
    ? new Blob([blob], { type: 'application/octet-stream' })
    : blob;
  const url = URL.createObjectURL(targetBlob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    try {
      link.click();
    } finally {
      link.remove();
    }
  } finally {
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, revokeDelayMs);
  }
}

/**
 * バイト数を人間が読みやすい単位（B / KB / MB / GB）にフォーマットします。
 */
export function formatFileSize(bytes?: number): string {
  if (bytes === undefined || Number.isNaN(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
