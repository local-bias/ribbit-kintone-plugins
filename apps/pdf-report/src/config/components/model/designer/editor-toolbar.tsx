import { Badge, Button, IconButton } from '@repo/design-system';
import {
  Eye,
  Grid,
  Magnet,
  Minus,
  Plus,
  Redo2,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { type ChangeEvent, type FC, useRef } from 'react';
import type { EditorPageTarget } from '@/lib/editor/types';

type EditorToolbarProps = {
  templateName: string;
  recordId: string;
  basePdfName: string;
  hasBasePdfField: boolean;
  pageCount: number;
  basePdfPageCount: number | null;
  activeTarget: EditorPageTarget;
  subtablePaginationEnabled: boolean;
  hasBasePdf: boolean;
  zoom: number;
  showGrid: boolean;
  snapEnabled: boolean;
  gridMm: number;
  canUndo: boolean;
  canRedo: boolean;
  dirty: boolean;
  saving: boolean;
  previewLoading: boolean;
  onChangeTarget: (target: EditorPageTarget) => void;
  onAddBlankPage: () => void;
  onRemoveCurrentBlankPage: () => void;
  onZoomChange: (nextZoom: number) => void;
  onToggleGrid: () => void;
  onToggleSnap: () => void;
  onChangeGridMm: (mm: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onUploadBasePdf: (file: { name: string; bytes: Uint8Array }) => void;
  onOpenAiTab: () => void;
  onTestPreview: () => void;
  onSave: () => void;
  onClose: () => void;
};

export const EditorToolbar: FC<EditorToolbarProps> = ({
  templateName,
  recordId,
  basePdfName,
  hasBasePdfField,
  pageCount,
  basePdfPageCount,
  activeTarget,
  subtablePaginationEnabled,
  hasBasePdf,
  zoom,
  showGrid,
  snapEnabled,
  gridMm,
  canUndo,
  canRedo,
  dirty,
  saving,
  previewLoading,
  onChangeTarget,
  onAddBlankPage,
  onRemoveCurrentBlankPage,
  onZoomChange,
  onToggleGrid,
  onToggleSnap,
  onChangeGridMm,
  onUndo,
  onRedo,
  onUploadBasePdf,
  onOpenAiTab,
  onTestPreview,
  onSave,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    onUploadBasePdf({ name: file.name, bytes });
  };

  return (
    <header className='flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-hairline bg-surface px-4 py-2'>
      {/* 左: テンプレート情報＆ページ切替 */}
      <div className='flex min-w-0 items-center gap-3'>
        <div className='min-w-0'>
          <div className='flex items-center gap-2'>
            <span className='truncate text-sm font-semibold text-fg'>{templateName}</span>
            <Badge tone='neutral'>#{recordId}</Badge>
            {dirty && <Badge tone='warning'>未保存</Badge>}
          </div>
          <div className='truncate text-2xs text-fg-muted'>
            {basePdfName ? `下敷きPDF: ${basePdfName}` : '白紙ベース'}
          </div>
        </div>

        <div className='h-6 w-px bg-hairline' aria-hidden='true' />

        {/* ページタブ */}
        <div className='flex items-center gap-1'>
          {Array.from({ length: Math.max(1, pageCount) }, (_, i) => i + 1).map((pageNum) => {
            const pageIndex = pageNum - 1;
            const isActive = activeTarget.kind === 'page' && activeTarget.pageIndex === pageIndex;
            const isOverflowPage = basePdfPageCount !== null && pageIndex >= basePdfPageCount;
            return (
              <Button
                key={`page-${pageNum}`}
                variant={isActive ? 'primary' : isOverflowPage ? 'destructive-outline' : 'outline'}
                size='sm'
                title={
                  isOverflowPage
                    ? '下敷きPDFのページ数を超えた超過ページです（削除可能）'
                    : undefined
                }
                onClick={() => onChangeTarget({ kind: 'page', pageIndex })}
              >
                {isOverflowPage ? `P${pageNum}(超過)` : `P${pageNum}`}
              </Button>
            );
          })}

          {subtablePaginationEnabled && (
            <Button
              variant={activeTarget.kind === 'continuation' ? 'primary' : 'outline'}
              size='sm'
              onClick={() => onChangeTarget({ kind: 'continuation' })}
            >
              続紙
            </Button>
          )}

          {!hasBasePdf && (
            <IconButton
              aria-label='白紙ページを追加'
              title='白紙ページを追加'
              size='sm'
              onClick={onAddBlankPage}
            >
              <Plus className='h-3.5 w-3.5' strokeWidth={1.75} />
            </IconButton>
          )}

          {pageCount > 1 &&
            activeTarget.kind === 'page' &&
            (!hasBasePdf ||
              (basePdfPageCount !== null && activeTarget.pageIndex >= basePdfPageCount)) && (
              <IconButton
                aria-label='現在のページを削除'
                title='現在のページを削除'
                size='sm'
                tone='destructive'
                onClick={onRemoveCurrentBlankPage}
              >
                <Trash2 className='h-3.5 w-3.5' strokeWidth={1.75} />
              </IconButton>
            )}
        </div>
      </div>

      {/* 中央: Undo/Redo・ズーム・グリッド/スナップ */}
      <div className='flex items-center gap-1.5'>
        <div className='flex items-center gap-0.5 rounded-control border border-hairline bg-bg-subtle p-0.5'>
          <IconButton
            aria-label='元に戻す (Ctrl+Z)'
            title='元に戻す (Ctrl+Z)'
            size='sm'
            disabled={!canUndo}
            onClick={onUndo}
          >
            <Undo2 className='h-3.5 w-3.5' strokeWidth={1.75} />
          </IconButton>
          <IconButton
            aria-label='やり直す (Ctrl+Y)'
            title='やり直す (Ctrl+Y)'
            size='sm'
            disabled={!canRedo}
            onClick={onRedo}
          >
            <Redo2 className='h-3.5 w-3.5' strokeWidth={1.75} />
          </IconButton>
        </div>

        <div className='flex items-center gap-0.5 rounded-control border border-hairline bg-bg-subtle p-0.5'>
          <IconButton
            aria-label='縮小'
            title='縮小'
            size='sm'
            disabled={zoom <= 0.5}
            onClick={() => onZoomChange(Math.max(0.5, Math.round((zoom - 0.1) * 10) / 10))}
          >
            <Minus className='h-3.5 w-3.5' strokeWidth={1.75} />
          </IconButton>
          <Button variant='ghost' size='sm' onClick={() => onZoomChange(1)} title='100%にリセット'>
            <span className='tabular-nums text-xs'>{Math.round(zoom * 100)}%</span>
          </Button>
          <IconButton
            aria-label='拡大'
            title='拡大'
            size='sm'
            disabled={zoom >= 2}
            onClick={() => onZoomChange(Math.min(2, Math.round((zoom + 0.1) * 10) / 10))}
          >
            <Plus className='h-3.5 w-3.5' strokeWidth={1.75} />
          </IconButton>
        </div>

        <div className='flex items-center gap-1 rounded-control border border-hairline bg-bg-subtle p-0.5'>
          <Button
            variant={showGrid ? 'outline' : 'ghost'}
            size='sm'
            startIcon={<Grid className='h-3.5 w-3.5' strokeWidth={1.75} />}
            onClick={onToggleGrid}
          >
            グリッド
          </Button>
          <Button
            variant={snapEnabled ? 'outline' : 'ghost'}
            size='sm'
            startIcon={<Magnet className='h-3.5 w-3.5' strokeWidth={1.75} />}
            onClick={onToggleSnap}
          >
            スナップ
          </Button>
          <select
            aria-label='グリッド間隔'
            value={gridMm}
            onChange={(e) => onChangeGridMm(Number(e.target.value))}
            className='h-8 cursor-pointer rounded-control border border-border bg-surface px-1.5 text-xs text-fg outline-none focus-visible:shadow-focus'
          >
            <option value={0.5}>0.5mm</option>
            <option value={1}>1mm</option>
            <option value={2}>2mm</option>
            <option value={5}>5mm</option>
          </select>
        </div>
      </div>

      {/* 右: アクション群 */}
      <div className='flex items-center gap-1.5'>
        {hasBasePdfField && (
          <>
            <input
              ref={fileInputRef}
              type='file'
              accept='application/pdf'
              className='hidden'
              onChange={handleFileChange}
            />
            <Button
              variant='outline'
              size='sm'
              startIcon={<Upload className='h-3.5 w-3.5' strokeWidth={1.75} />}
              onClick={() => fileInputRef.current?.click()}
            >
              PDF差し替え
            </Button>
          </>
        )}

        <Button
          variant='outline'
          size='sm'
          startIcon={<Sparkles className='h-3.5 w-3.5' strokeWidth={1.75} />}
          onClick={onOpenAiTab}
        >
          AI補助
        </Button>

        <Button
          variant='outline'
          size='sm'
          loading={previewLoading}
          startIcon={<Eye className='h-3.5 w-3.5' strokeWidth={1.75} />}
          onClick={onTestPreview}
        >
          テストPDF
        </Button>

        <Button
          variant='primary'
          size='sm'
          loading={saving}
          startIcon={<Save className='h-3.5 w-3.5' strokeWidth={1.75} />}
          onClick={onSave}
        >
          {saving ? '保存中...' : '保存'}
        </Button>

        <IconButton
          aria-label='閉じる'
          title='閉じる'
          size='sm'
          disabled={saving}
          onClick={onClose}
        >
          <X className='h-4 w-4' strokeWidth={1.75} />
        </IconButton>
      </div>
    </header>
  );
};
