import { getQuery, type kintoneAPI } from '@konomi-app/kintone-utilities';
import type { Font } from '@pdfme/common';
import {
  Alert,
  Badge,
  Button,
  Combobox,
  Dialog,
  ProgressBar,
  rbToast,
  Stack,
} from '@repo/design-system';
import { Archive, Download, Files, FileText } from 'lucide-react';
import { type FC, useEffect, useMemo, useRef, useState } from 'react';
import { GUEST_SPACE_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { resolvePdfmeFonts } from '@/lib/pdf/font-loader';
import {
  type BulkOutputMode,
  type BulkProgress,
  type BulkRecordPart,
  buildBulkOutputFileName,
  generateBulkReport,
  splitRecordsIntoParts,
  triggerBrowserDownload,
} from '@/lib/pdf/generator';
import {
  type FetchAllRecordsProgress,
  fetchAllMatchingRecords,
  KINTONE_OFFSET_MAX_RECORDS,
} from '@/lib/record-fetcher';
import { type LoadedTemplateAsset, loadTemplateAsset } from '@/lib/template-repository';
import type { PluginCommonConfig, PluginCondition } from '@/schema/plugin-config';

type BulkExportButtonProps = {
  common: PluginCommonConfig;
  conditions: PluginCondition[];
  appId: string;
  displayedRecords: kintoneAPI.RecordData[];
};

type RecordScope = 'query' | 'displayed';
type DialogPhase = 'idle' | 'fetching' | 'confirm' | 'exporting' | 'summary';
type PartStatus = 'pending' | 'running' | 'done' | 'error';

type DialogNotice = {
  tone: 'info' | 'warning' | 'destructive';
  message: string;
};

type ExportPartItem = {
  part: BulkRecordPart<kintoneAPI.RecordData>;
  fileName: string;
  status: PartStatus;
  errorMessage?: string;
};

type ExportSession = {
  condition: PluginCondition;
  mode: BulkOutputMode;
  asset: LoadedTemplateAsset;
  resolvedFont: { font: Font; primaryFontName: string } | null;
  now: Date;
  totalRecords: number;
  parts: ExportPartItem[];
  /** カーソル上限フォールバック時の件数制限警告（セッション固有） */
  truncationWarning: string | null;
};

type ActiveExportProgress = {
  partIndex: number;
  totalParts: number;
  completedRecordsBeforePart: number;
  totalRecords: number;
  partProgress: BulkProgress;
};

const MULTI_DOWNLOAD_INTERVAL_MS = 250;

const formatErrorMessage = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  if (error && typeof error === 'object') {
    const msg =
      'message' in error && typeof (error as { message?: unknown }).message === 'string'
        ? (error as { message: string }).message
        : null;
    const code =
      'code' in error && typeof (error as { code?: unknown }).code === 'string'
        ? (error as { code: string }).code
        : null;
    if (msg && code) {
      return `${msg} (${code})`;
    }
    if (msg) {
      return msg;
    }
  }
  return String(error);
};

const sleepWithSignal = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });

const partStatusBadge = (
  status: PartStatus
): { label: string; tone: 'neutral' | 'primary' | 'success' | 'destructive' } => {
  switch (status) {
    case 'done':
      return { label: '出力済み', tone: 'success' };
    case 'running':
      return { label: '生成中', tone: 'primary' };
    case 'error':
      return { label: 'エラー', tone: 'destructive' };
    default:
      return { label: '未出力', tone: 'neutral' };
  }
};

export const BulkExportButton: FC<BulkExportButtonProps> = ({
  common,
  conditions,
  appId,
  displayedRecords,
}) => {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(conditions[0]?.id ?? '');
  const selectedCondition = conditions.find((c) => c.id === selectedId) ?? conditions[0];

  const [mode, setMode] = useState<BulkOutputMode>(
    selectedCondition?.indexOutput.defaultMode ?? 'zip'
  );
  const [scope, setScope] = useState<RecordScope>('displayed');
  const [phase, setPhase] = useState<DialogPhase>('idle');
  const [fetchProgress, setFetchProgress] = useState<FetchAllRecordsProgress | null>(null);
  const [exportProgress, setExportProgress] = useState<ActiveExportProgress | null>(null);
  const [session, setSession] = useState<ExportSession | null>(null);
  const [activeSinglePart, setActiveSinglePart] = useState<number | null>(null);
  const [notice, setNotice] = useState<DialogNotice | null>(null);

  const sessionRef = useRef<ExportSession | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, []);

  const conditionOptions = useMemo(
    () =>
      conditions.map((cond) => ({
        value: cond.id,
        label: cond.name,
        meta: `テンプレート #${cond.templateRecordId} · 最大 ${cond.indexOutput.maxRecords.toLocaleString()} 件/ファイル`,
        icon: <FileText size={16} strokeWidth={1.75} />,
      })),
    [conditions]
  );

  if (!selectedCondition) return null;

  const isBusy = phase === 'fetching' || phase === 'exporting' || activeSinglePart !== null;

  const updateSession = (
    updater: ExportSession | null | ((prev: ExportSession | null) => ExportSession | null)
  ) => {
    const next = typeof updater === 'function' ? updater(sessionRef.current) : updater;
    sessionRef.current = next;
    setSession(next);
  };

  const resetAndClose = () => {
    if (isBusy) return;
    updateSession(null);
    setPhase('idle');
    setFetchProgress(null);
    setExportProgress(null);
    setActiveSinglePart(null);
    setNotice(null);
    setOpen(false);
  };

  const handleOpen = () => {
    setMode(selectedCondition.indexOutput.defaultMode);
    setPhase('idle');
    setFetchProgress(null);
    setExportProgress(null);
    setActiveSinglePart(null);
    updateSession(null);
    setNotice(null);
    setOpen(true);
  };

  const handleConditionChange = (id: string) => {
    if (!id) return;
    setSelectedId(id);
    const next = conditions.find((c) => c.id === id);
    if (next) {
      setMode(next.indexOutput.defaultMode);
    }
  };

  const ensureResolvedFont = async (
    currentSession: ExportSession,
    signal: AbortSignal
  ): Promise<{ font: Font; primaryFontName: string }> => {
    if (currentSession.resolvedFont) {
      return currentSession.resolvedFont;
    }
    signal.throwIfAborted();
    const resolved = await resolvePdfmeFonts({
      fontConfig: common.fonts,
      customFontBytes: currentSession.asset.customFontBytes,
      customFontName: currentSession.asset.customFontName,
    });
    signal.throwIfAborted();
    updateSession((prev) => (prev ? { ...prev, resolvedFont: resolved } : prev));
    return resolved;
  };

  const setPartState = (partIndex: number, status: PartStatus, errorMessage?: string) => {
    updateSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        parts: prev.parts.map((item) =>
          item.part.partIndex === partIndex ? { ...item, status, errorMessage } : item
        ),
      };
    });
  };

  const executePartsExport = async (initialSession: ExportSession) => {
    if (abortControllerRef.current) return;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setPhase('exporting');
    setExportProgress(null);
    setNotice(null);

    let completedPartsCount = 0;
    let currentRunningPartIndex: number | null = null;

    try {
      const resolvedFont = await ensureResolvedFont(initialSession, controller.signal);
      let completedRecordsBeforePart = 0;

      for (const item of initialSession.parts) {
        controller.signal.throwIfAborted();
        const { part } = item;
        currentRunningPartIndex = part.partIndex;
        setPartState(part.partIndex, 'running');
        if (mountedRef.current) {
          setExportProgress({
            partIndex: part.partIndex,
            totalParts: part.totalParts,
            completedRecordsBeforePart,
            totalRecords: initialSession.totalRecords,
            partProgress: {
              current: 0,
              total: part.records.length,
              recordId: '',
              phase: 'generating',
            },
          });
        }

        const result = await generateBulkReport({
          asset: initialSession.asset,
          records: part.records,
          appId,
          mode: initialSession.mode,
          fileNameTemplate: initialSession.condition.fileNameTemplate,
          zipFileNameTemplate: initialSession.condition.zipFileNameTemplate,
          fontConfig: common.fonts,
          guestSpaceId: GUEST_SPACE_ID,
          signal: controller.signal,
          resolvedFont,
          now: initialSession.now,
          partInfo: {
            partIndex: part.partIndex,
            totalParts: part.totalParts,
          },
          onProgress: (partProgress) => {
            if (!mountedRef.current) return;
            setExportProgress({
              partIndex: part.partIndex,
              totalParts: part.totalParts,
              completedRecordsBeforePart,
              totalRecords: initialSession.totalRecords,
              partProgress,
            });
          },
        });

        controller.signal.throwIfAborted();
        if (!mountedRef.current) return;
        triggerBrowserDownload(result.bytes, result.fileName, result.mimeType);
        setPartState(part.partIndex, 'done');
        currentRunningPartIndex = null;
        completedPartsCount += 1;
        completedRecordsBeforePart += part.records.length;

        if (part.partIndex < part.totalParts) {
          await sleepWithSignal(MULTI_DOWNLOAD_INTERVAL_MS, controller.signal);
        }
      }

      if (!mountedRef.current) return;

      if (initialSession.parts.length === 1) {
        const onlyPart = initialSession.parts[0];
        updateSession(null);
        setPhase('idle');
        setExportProgress(null);
        setOpen(false);
        rbToast.success(
          `${initialSession.totalRecords.toLocaleString()}件の帳票を ${onlyPart?.fileName ?? ''} として出力しました`
        );
      } else {
        setPhase('summary');
        setExportProgress(null);
        rbToast.success(
          `合計 ${initialSession.totalRecords.toLocaleString()}件の帳票を ${initialSession.parts.length} ファイルに分割して出力しました`
        );
      }
    } catch (error) {
      if (!mountedRef.current) return;
      const isAborted = controller.signal.aborted;
      const errorMessage = formatErrorMessage(error);

      if (currentRunningPartIndex !== null) {
        setPartState(
          currentRunningPartIndex,
          isAborted ? 'pending' : 'error',
          isAborted ? undefined : errorMessage
        );
      }

      if (isAborted) {
        if (completedPartsCount > 0) {
          setPhase('summary');
          setNotice({
            tone: 'info',
            message: `${completedPartsCount} / ${initialSession.parts.length} パートまで出力した時点でキャンセルしました。未出力のパートは下の一覧から個別にダウンロードできます。`,
          });
        } else {
          updateSession(null);
          setPhase('idle');
          setNotice({ tone: 'info', message: '一括PDF出力をキャンセルしました。' });
        }
      } else if (initialSession.parts.length > 1) {
        setPhase('summary');
        setNotice({
          tone: 'destructive',
          message: `一括PDF出力中にエラーが発生しました: ${errorMessage}`,
        });
      } else {
        updateSession(null);
        setPhase('idle');
        setNotice({
          tone: 'destructive',
          message: `一括PDF出力に失敗しました: ${errorMessage}`,
        });
      }
      setExportProgress(null);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handlePrepare = async () => {
    if (abortControllerRef.current) return;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setPhase('fetching');
    setFetchProgress(null);
    setExportProgress(null);
    setNotice(null);
    updateSession(null);

    try {
      let targetRecords: kintoneAPI.RecordData[];
      let truncationWarning: string | null = null;

      if (scope === 'displayed') {
        targetRecords = [...displayedRecords];
      } else {
        const rawQuery = getQuery() ?? '';
        const fetched = await fetchAllMatchingRecords({
          appId,
          rawQuery,
          guestSpaceId: GUEST_SPACE_ID,
          signal: controller.signal,
          onProgress: (p) => {
            if (mountedRef.current) {
              setFetchProgress(p);
            }
          },
        });
        targetRecords = fetched.records;

        if (fetched.truncatedByOffsetLimit) {
          truncationWarning = `kintone のカーソル作成上限に達したため通常取得へ切り替えました。仕様上限の先頭 ${KINTONE_OFFSET_MAX_RECORDS.toLocaleString()} 件までを分割出力します（残りは絞り込み条件を分けて出力してください）。`;
        }
      }

      if (targetRecords.length === 0) {
        if (mountedRef.current) {
          setPhase('idle');
          setNotice({ tone: 'destructive', message: '出力対象のレコードがありません。' });
        }
        return;
      }

      controller.signal.throwIfAborted();

      const asset = await loadTemplateAsset({
        templateApp: common.templateApp,
        recordId: selectedCondition.templateRecordId,
        guestSpaceId: GUEST_SPACE_ID,
      });

      controller.signal.throwIfAborted();
      if (!mountedRef.current) return;

      const now = new Date();
      const rawParts = splitRecordsIntoParts(
        targetRecords,
        selectedCondition.indexOutput.maxRecords
      );
      const partItems: ExportPartItem[] = rawParts.map((part) => ({
        part,
        fileName: buildBulkOutputFileName({
          mode,
          zipFileNameTemplate: selectedCondition.zipFileNameTemplate,
          templateName: asset.name,
          now,
          partIndex: part.partIndex,
          totalParts: part.totalParts,
        }),
        status: 'pending',
      }));

      const nextSession: ExportSession = {
        condition: selectedCondition,
        mode,
        asset,
        resolvedFont: null,
        now,
        totalRecords: targetRecords.length,
        parts: partItems,
        truncationWarning,
      };

      updateSession(nextSession);
      setFetchProgress(null);

      // 複数ファイルへ分割される場合は、出力開始前に総件数・分割数と複数DLの注意を事前確認する
      if (partItems.length >= 2) {
        setPhase('confirm');
        abortControllerRef.current = null;
        return;
      }

      abortControllerRef.current = null;
      await executePartsExport(nextSession);
    } catch (error) {
      if (!mountedRef.current) return;
      setPhase('idle');
      setFetchProgress(null);
      if (controller.signal.aborted) {
        setNotice({ tone: 'info', message: '一括PDF出力をキャンセルしました。' });
      } else {
        setNotice({
          tone: 'destructive',
          message: `一括PDF出力に失敗しました: ${formatErrorMessage(error)}`,
        });
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleConfirmStart = () => {
    const current = sessionRef.current;
    if (!current || abortControllerRef.current) return;
    void executePartsExport(current);
  };

  const handleDownloadSinglePart = async (partIndex: number) => {
    const current = sessionRef.current;
    if (!current || abortControllerRef.current) return;
    const targetItem = current.parts.find((item) => item.part.partIndex === partIndex);
    if (!targetItem) return;

    const prevStatus = targetItem.status;
    const prevErrorMessage = targetItem.errorMessage;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setActiveSinglePart(partIndex);
    setPartState(partIndex, 'running');
    setExportProgress(null);
    setNotice(null);

    try {
      const resolvedFont = await ensureResolvedFont(current, controller.signal);
      const result = await generateBulkReport({
        asset: current.asset,
        records: targetItem.part.records,
        appId,
        mode: current.mode,
        fileNameTemplate: current.condition.fileNameTemplate,
        zipFileNameTemplate: current.condition.zipFileNameTemplate,
        fontConfig: common.fonts,
        guestSpaceId: GUEST_SPACE_ID,
        signal: controller.signal,
        resolvedFont,
        now: current.now,
        partInfo: {
          partIndex: targetItem.part.partIndex,
          totalParts: targetItem.part.totalParts,
        },
        onProgress: (partProgress) => {
          if (!mountedRef.current) return;
          setExportProgress({
            partIndex: targetItem.part.partIndex,
            totalParts: targetItem.part.totalParts,
            completedRecordsBeforePart: 0,
            totalRecords: targetItem.part.records.length,
            partProgress,
          });
        },
      });

      controller.signal.throwIfAborted();
      if (!mountedRef.current) return;
      triggerBrowserDownload(result.bytes, result.fileName, result.mimeType);
      setPartState(partIndex, 'done');
      rbToast.success(`パート ${partIndex}（${result.fileName}）をダウンロードしました`);
    } catch (error) {
      if (!mountedRef.current) return;
      if (controller.signal.aborted) {
        setPartState(partIndex, prevStatus, prevErrorMessage);
        setNotice({ tone: 'info', message: `パート ${partIndex} の出力をキャンセルしました。` });
      } else {
        const message = formatErrorMessage(error);
        setPartState(partIndex, 'error', message);
        setNotice({
          tone: 'destructive',
          message: `パート ${partIndex} の出力に失敗しました: ${message}`,
        });
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      if (mountedRef.current) {
        setActiveSinglePart(null);
        setExportProgress(null);
      }
    }
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
  };

  const displayedPartCount = Math.ceil(
    displayedRecords.length / Math.max(1, selectedCondition.indexOutput.maxRecords)
  );

  const fetchPercent =
    fetchProgress?.total && fetchProgress.total > 0
      ? Math.min(100, Math.round((fetchProgress.fetched / fetchProgress.total) * 100))
      : 0;

  const overallPercent = exportProgress
    ? exportProgress.totalRecords > 0
      ? Math.min(
          100,
          Math.round(
            ((exportProgress.completedRecordsBeforePart + exportProgress.partProgress.current) /
              exportProgress.totalRecords) *
              100
          )
        )
      : 0
    : 0;

  const exportProgressLabel = (() => {
    if (!exportProgress) {
      return 'フォント・テンプレートを準備中...';
    }
    const { partIndex, totalParts, completedRecordsBeforePart, totalRecords, partProgress } =
      exportProgress;
    const partPrefix = totalParts > 1 ? `パート ${partIndex}/${totalParts} · ` : '';
    if (partProgress.phase === 'packaging') {
      return `${partPrefix}${
        (session?.mode ?? mode) === 'zip' ? 'ZIPファイルを作成中...' : 'PDFを結合中...'
      }`;
    }
    const overallCurrent = completedRecordsBeforePart + partProgress.current;
    if (totalParts > 1 && activeSinglePart === null) {
      return `${partPrefix}PDF生成中 (${partProgress.current.toLocaleString()} / ${partProgress.total.toLocaleString()} 件 · 全体 ${overallCurrent.toLocaleString()} / ${totalRecords.toLocaleString()} 件)`;
    }
    return `${partPrefix}PDF生成中 (${partProgress.current.toLocaleString()} / ${partProgress.total.toLocaleString()} 件)`;
  })();

  const fetchProgressLabel = (() => {
    if (!fetchProgress) {
      return 'レコード・テンプレートを読み込み中...';
    }
    if (fetchProgress.total !== null) {
      return `レコードを取得中 (${fetchProgress.fetched.toLocaleString()} / ${fetchProgress.total.toLocaleString()} 件)...`;
    }
    return `レコードを取得中 (${fetchProgress.fetched.toLocaleString()} 件取得済み)...`;
  })();

  const donePartsCount = session ? session.parts.filter((p) => p.status === 'done').length : 0;

  return (
    <>
      <Button
        variant='primary'
        size='md'
        startIcon={<Archive className='h-4 w-4' strokeWidth={1.75} />}
        onClick={handleOpen}
      >
        {t('desktop.button.bulkExport')}
      </Button>

      <Dialog.Root open={open} dismissible={!isBusy} onClose={resetAndClose} size='md'>
        <Dialog.Header closeLabel={t('desktop.bulk.close')}>
          <Dialog.Title>{t('desktop.bulk.title')}</Dialog.Title>
          <Dialog.Description>
            対象レコード範囲と出力形式を選択してクライアント完結で帳票を生成します。
          </Dialog.Description>
        </Dialog.Header>

        <Dialog.Body>
          <Stack gap='md'>
            {session?.truncationWarning && (
              <Alert tone='warning'>{session.truncationWarning}</Alert>
            )}
            {notice && <Alert tone={notice.tone}>{notice.message}</Alert>}

            {(phase === 'idle' || phase === 'fetching') && (
              <>
                <Combobox
                  label='出力する帳票テンプレート'
                  value={selectedCondition.id}
                  options={conditionOptions}
                  disabled={isBusy}
                  clearable={false}
                  onChange={(id) => handleConditionChange(id)}
                />

                <div>
                  <div className='mb-1.5 text-xs font-semibold text-fg-muted'>対象レコード範囲</div>
                  <div className='grid grid-cols-2 gap-2.5'>
                    <button
                      type='button'
                      disabled={isBusy}
                      onClick={() => setScope('displayed')}
                      className={`cursor-pointer rounded-control border p-3 text-left transition ${
                        scope === 'displayed'
                          ? 'border-primary bg-primary-wash text-primary'
                          : 'border-hairline bg-surface text-fg hover:bg-surface-subtle'
                      }`}
                    >
                      <div className='text-xs font-semibold'>現在ページの表示分</div>
                      <div className='mt-0.5 text-2xs text-fg-muted tabular-nums'>
                        {displayedRecords.length.toLocaleString()} 件
                        {displayedPartCount >= 2 ? `（${displayedPartCount} ファイルに分割）` : ''}
                      </div>
                    </button>
                    <button
                      type='button'
                      disabled={isBusy}
                      onClick={() => setScope('query')}
                      className={`cursor-pointer rounded-control border p-3 text-left transition ${
                        scope === 'query'
                          ? 'border-primary bg-primary-wash text-primary'
                          : 'border-hairline bg-surface text-fg hover:bg-surface-subtle'
                      }`}
                    >
                      <div className='text-xs font-semibold'>現在の絞り込み全件</div>
                      <div className='mt-0.5 text-2xs text-fg-muted tabular-nums'>
                        最大 {selectedCondition.indexOutput.maxRecords.toLocaleString()}{' '}
                        件ごとに自動分割
                      </div>
                    </button>
                  </div>
                </div>

                <div>
                  <div className='mb-1.5 text-xs font-semibold text-fg-muted'>出力形式</div>
                  <div className='grid grid-cols-2 gap-2.5'>
                    <button
                      type='button'
                      disabled={isBusy}
                      onClick={() => setMode('zip')}
                      className={`flex cursor-pointer items-center gap-2 rounded-control border p-3 text-left text-xs transition ${
                        mode === 'zip'
                          ? 'border-primary bg-primary-wash text-primary'
                          : 'border-hairline bg-surface text-fg hover:bg-surface-subtle'
                      }`}
                    >
                      <Archive className='h-4 w-4 shrink-0' strokeWidth={1.75} />
                      <span className='font-semibold'>{t('desktop.bulk.mode.zip')}</span>
                    </button>
                    <button
                      type='button'
                      disabled={isBusy}
                      onClick={() => setMode('merged')}
                      className={`flex cursor-pointer items-center gap-2 rounded-control border p-3 text-left text-xs transition ${
                        mode === 'merged'
                          ? 'border-primary bg-primary-wash text-primary'
                          : 'border-hairline bg-surface text-fg hover:bg-surface-subtle'
                      }`}
                    >
                      <Files className='h-4 w-4 shrink-0' strokeWidth={1.75} />
                      <span className='font-semibold'>{t('desktop.bulk.mode.merged')}</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            {phase === 'fetching' && (
              <ProgressBar
                indeterminate={!fetchProgress || fetchProgress.total === null}
                value={fetchPercent}
                label={fetchProgressLabel}
                detail={
                  fetchProgress && fetchProgress.total !== null ? `${fetchPercent}%` : undefined
                }
              />
            )}

            {phase === 'confirm' && session && (
              <Stack gap='sm'>
                <Alert tone='info'>
                  対象レコードが <strong>{session.totalRecords.toLocaleString()} 件</strong>{' '}
                  見つかりました。1ファイルあたり最大{' '}
                  {session.condition.indexOutput.maxRecords.toLocaleString()} 件のため、
                  <strong>{session.parts.length} ファイル</strong>（
                  {session.mode === 'zip' ? 'ZIP' : '結合PDF'}）に分割して順番に出力します。
                </Alert>
                <p className='m-0 text-xs leading-relaxed text-fg-muted'>
                  ブラウザで「複数ファイルのダウンロード」の許可を求められた場合は許可してください。万が一ブロックされたパートがあっても、完了画面から個別に再ダウンロードできます。
                </p>
                <div className='max-h-52 space-y-1.5 overflow-y-auto rounded-control border border-hairline bg-surface-subtle p-2.5'>
                  {session.parts.map((item) => (
                    <div
                      key={item.part.partIndex}
                      className='flex items-center justify-between gap-2 text-xs'
                    >
                      <span className='min-w-0 truncate font-medium text-fg'>{item.fileName}</span>
                      <span className='shrink-0 text-2xs text-fg-muted tabular-nums'>
                        {item.part.startNumber.toLocaleString()}〜
                        {item.part.endNumber.toLocaleString()}件目（
                        {item.part.records.length.toLocaleString()}件）
                      </span>
                    </div>
                  ))}
                </div>
              </Stack>
            )}

            {(phase === 'exporting' || activeSinglePart !== null) && (
              <ProgressBar
                indeterminate={!exportProgress}
                value={overallPercent}
                label={exportProgressLabel}
                detail={exportProgress ? `${overallPercent}%` : undefined}
              />
            )}

            {(phase === 'exporting' || phase === 'summary') &&
              session &&
              session.parts.length >= 2 && (
                <Stack gap='sm'>
                  {phase === 'summary' && (
                    <Alert tone={donePartsCount === session.parts.length ? 'success' : 'info'}>
                      {donePartsCount === session.parts.length
                        ? `全 ${session.parts.length} ファイル（合計 ${session.totalRecords.toLocaleString()} 件）の出力が完了しました。ダウンロードが漏れたファイルは下のボタンから個別に再ダウンロードできます。`
                        : `${donePartsCount} / ${session.parts.length} ファイルが出力済みです。必要なパートを個別にダウンロードできます。`}
                    </Alert>
                  )}

                  <div className='max-h-60 space-y-2 overflow-y-auto rounded-control border border-hairline bg-surface-subtle p-2.5'>
                    {session.parts.map((item) => {
                      const badge = partStatusBadge(item.status);
                      const isThisRunning = activeSinglePart === item.part.partIndex;
                      return (
                        <div
                          key={item.part.partIndex}
                          className='flex items-center justify-between gap-2 rounded-control border border-hairline bg-surface px-3 py-2'
                        >
                          <div className='min-w-0 flex-1'>
                            <div className='flex items-center gap-1.5'>
                              <span className='truncate text-xs font-semibold text-fg'>
                                {item.fileName}
                              </span>
                              <Badge tone={badge.tone}>{badge.label}</Badge>
                            </div>
                            <div className='mt-0.5 text-2xs text-fg-muted tabular-nums'>
                              パート {item.part.partIndex}/{item.part.totalParts} ·{' '}
                              {item.part.startNumber.toLocaleString()}〜
                              {item.part.endNumber.toLocaleString()}件目（
                              {item.part.records.length.toLocaleString()}件）
                            </div>
                            {item.errorMessage && (
                              <div className='mt-0.5 text-2xs text-destructive'>
                                {item.errorMessage}
                              </div>
                            )}
                          </div>

                          {phase === 'summary' && (
                            <Button
                              variant='outline'
                              size='sm'
                              disabled={isBusy}
                              loading={isThisRunning}
                              startIcon={<Download className='h-3.5 w-3.5' strokeWidth={1.75} />}
                              onClick={() => {
                                void handleDownloadSinglePart(item.part.partIndex);
                              }}
                            >
                              {item.status === 'done' ? '再ダウンロード' : 'ダウンロード'}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Stack>
              )}
          </Stack>
        </Dialog.Body>

        <Dialog.Footer>
          {isBusy ? (
            <Button variant='destructive-outline' onClick={handleCancel}>
              {t('desktop.bulk.cancel')}
            </Button>
          ) : phase === 'confirm' && session ? (
            <>
              <Button
                variant='outline'
                onClick={() => {
                  updateSession(null);
                  setNotice(null);
                  setPhase('idle');
                }}
              >
                戻る
              </Button>
              <Button variant='primary' onClick={handleConfirmStart}>
                {session.parts.length} ファイルの出力を開始
              </Button>
            </>
          ) : phase === 'summary' ? (
            <Button variant='primary' onClick={resetAndClose}>
              {t('desktop.bulk.close')}
            </Button>
          ) : (
            <>
              <Button variant='outline' onClick={resetAndClose}>
                {t('desktop.bulk.close')}
              </Button>
              <Button variant='primary' onClick={handlePrepare}>
                {t('desktop.bulk.start')}
              </Button>
            </>
          )}
        </Dialog.Footer>
      </Dialog.Root>
    </>
  );
};
