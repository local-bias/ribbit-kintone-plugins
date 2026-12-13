import { Button, Inline, Stack } from '@repo/design-system';
import { useAtom, useSetAtom } from 'jotai';
import { AlertTriangle, RotateCcw, Save } from 'lucide-react';
import { type MouseEvent, useRef } from 'react';
import { MAX_CODE_BYTES } from '@/lib/constants';
import { t } from '@/lib/i18n';
import type { Asset } from '@/schema/asset';
import { codeDraftAtom, isStaleDraft, saveAssetAtom } from '../states/asset-edit';
import { isTrustedEvent, useEditAction } from './use-edit-action';

const encoder = new TextEncoder();

const countLines = (code: string): number => code.split(/\r\n|\r|\n/).length;

/**
 * 行番号つきのコード編集
 *
 * 構文ハイライトはv1では入れない(バンドルサイズ優先)。AIを介さずに直せる逃げ道として、手動編集を必ず残す。
 * 編集中の内容は`codeDraftAtom`に置き、パネルを閉じる・戻る・画面遷移の前に破棄を確認する
 *
 * @see docs/06-ui.md 4章・5章「詳細(コード表示)」
 */
export function CodeEditor(props: { asset: Asset; label: string }) {
  const { asset, label } = props;
  const [draft, setDraft] = useAtom(codeDraftAtom);
  const save = useSetAtom(saveAssetAtom);
  const [busy, run] = useEditAction();
  const gutterRef = useRef<HTMLPreElement>(null);

  const code = draft?.assetId === asset.id ? draft.code : asset.code;
  const dirty = code !== asset.code;
  const tooLarge = encoder.encode(code).length > MAX_CODE_BYTES;

  const stale = isStaleDraft(draft, asset);

  const handleChange = (value: string) =>
    setDraft(
      value === asset.code
        ? null
        : {
            assetId: asset.id,
            code: value,
            // 編集を始めたときの版を覚える(続けて編集しても変えない)
            baseRevision: draft?.assetId === asset.id ? draft.baseRevision : asset.revision,
          }
    );

  const handleSave = (event: MouseEvent) => {
    if (!isTrustedEvent(event)) return;
    void run(() => save({ asset, patch: { code } }));
  };

  return (
    <Stack gap='xs'>
      <div className='grid h-96 grid-cols-[auto_1fr] overflow-hidden rounded-control border border-border bg-surface font-mono text-xs leading-[1.6] focus-within:border-primary focus-within:shadow-focus'>
        <pre
          ref={gutterRef}
          aria-hidden='true'
          className='m-0 overflow-hidden border-r border-hairline bg-bg-subtle py-2.5 pr-2.5 pl-3 text-right font-mono text-xs leading-[1.6] text-fg-subtle tabular-nums select-none'
        >
          {Array.from({ length: countLines(code) }, (_, index) => index + 1).join('\n')}
        </pre>
        <textarea
          value={code}
          onChange={(event) => handleChange(event.target.value)}
          onScroll={(event) => {
            if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop;
          }}
          aria-label={label}
          spellCheck={false}
          autoCapitalize='off'
          autoComplete='off'
          wrap='off'
          readOnly={busy}
          className='m-0 resize-none border-0 bg-surface p-2.5 font-mono text-xs leading-[1.6] whitespace-pre text-fg outline-none [tab-size:2]'
        />
      </div>
      <Inline gap='xs'>
        <Button
          variant='primary'
          size='sm'
          loading={busy}
          disabled={!dirty || tooLarge || stale}
          startIcon={<Save className='size-3.5' strokeWidth={1.75} />}
          onClick={handleSave}
        >
          {t('desktop.code.save')}
        </Button>
        <Button
          variant='outline'
          size='sm'
          disabled={!dirty || busy}
          startIcon={<RotateCcw className='size-3.5' strokeWidth={1.75} />}
          onClick={() => setDraft(null)}
        >
          {t('desktop.code.discard')}
        </Button>
        <output className='text-xs text-fg-muted'>
          {stale ? (
            <span className='inline-flex items-center gap-1 font-medium text-warning-fg'>
              <AlertTriangle className='size-3.5 shrink-0' strokeWidth={2} aria-hidden='true' />
              <span>{t('desktop.code.stale')}</span>
            </span>
          ) : tooLarge ? (
            <span className='inline-flex items-center gap-1 font-medium text-destructive-fg-soft'>
              <AlertTriangle className='size-3.5 shrink-0' strokeWidth={2} aria-hidden='true' />
              <span>{t('desktop.code.tooLarge', String(MAX_CODE_BYTES / 1024))}</span>
            </span>
          ) : dirty ? (
            <span>{t('desktop.code.unsaved')}</span>
          ) : null}
        </output>
      </Inline>
    </Stack>
  );
}
