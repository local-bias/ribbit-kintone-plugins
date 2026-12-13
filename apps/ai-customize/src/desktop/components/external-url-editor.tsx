import { Alert, Button, IconButton, Stack, TextField } from '@repo/design-system';
import { clsx } from 'clsx';
import { AlertTriangle, CheckCircle2, Plus, X, XCircle } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import type { AssetUsage, UnregisteredTarget } from '@/lib/asset-usage';
import {
  appendExternalPattern,
  listExternalUrlLines,
  matchExternalTarget,
  removeExternalLine,
} from '@/lib/external-target';
import { t } from '@/lib/i18n';
import type { Asset } from '@/schema/asset';
import { formatLines } from './asset-labels';
import type { ConfirmRequest } from './confirm-dialog';
import { isTrustedEvent } from './use-edit-action';

/** 通信先1件に一致する、コードの中の外部通信の行 */
const linesFor = (pattern: string, usage: readonly AssetUsage[]): number[] =>
  usage.flatMap((item) =>
    (item.type === 'proxy' || item.type === 'resource') &&
    item.target !== null &&
    matchExternalTarget(item.target, [pattern])
      ? [item.line]
      : []
  );

/**
 * 外部通信の通信先(1行1パターン)の一覧と編集
 *
 * 編集は「通信先」フィールドの値に対して行い、コメント行は残す。
 * 外すのは安全側なので確認しない。コードが使う未登録の送信先の追加は、確認してから行う
 *
 * @see docs/06-ui.md 5章「権限(カスタマイズ単位)」
 */
export function ExternalUrlEditor(props: {
  asset: Asset;
  usage: readonly AssetUsage[];
  unregistered: readonly UnregisteredTarget[];
  editable: boolean;
  /** 外部通信が「指定先のみ」でない(一覧は残すが、いまは使われない) */
  inactive: boolean;
  busy: boolean;
  save: (externalUrlsText: string) => Promise<boolean>;
  confirm: (request: ConfirmRequest) => Promise<boolean>;
}) {
  const { asset, usage, unregistered, editable, inactive, busy, save, confirm } = props;
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const lines = listExternalUrlLines(asset.externalUrlsText);
  const disabled = !editable || busy;

  const add = async (raw: string): Promise<boolean> => {
    const result = appendExternalPattern(asset.externalUrlsText, raw);
    if (!result.ok) {
      setError(t(`desktop.urls.error.${result.reason}`));
      return false;
    }
    setError('');
    return save(result.text);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    // 通信先を増やす操作なので、利用者の操作によるものだけを受け付ける
    if (!isTrustedEvent(event)) return;
    if (await add(input)) setInput('');
  };

  const addUnregistered = async (target: UnregisteredTarget) => {
    const confirmed = await confirm({
      title: t('desktop.urls.addTitle'),
      body: t('desktop.urls.addBody', target.pattern, formatLines(target.lines)),
      confirmLabel: t('desktop.urls.add'),
    });
    if (confirmed) await add(target.pattern);
  };

  return (
    <div className='border-l-2 border-hairline pl-3'>
      <Stack gap='xs'>
        {inactive && <p className='m-0 text-xs text-fg-muted'>{t('desktop.urls.inactive')}</p>}
        {lines.length === 0 ? (
          <p className='m-0 text-xs text-fg-muted'>{t('desktop.urls.empty')}</p>
        ) : (
          <ul
            aria-label={t('desktop.urls.title')}
            className='m-0 flex list-none flex-col gap-1.5 p-0'
          >
            {lines.map(({ line, raw, result }) => {
              const used = result.ok ? linesFor(result.pattern, usage) : [];
              return (
                <li
                  key={line}
                  className='flex flex-wrap items-center gap-x-2 gap-y-1 rounded-control border border-hairline bg-bg-subtle px-2.5 py-1.5'
                >
                  <code className='font-mono text-xs text-fg wrap-anywhere'>
                    {result.ok ? result.pattern : raw}
                  </code>
                  {result.ok ? (
                    <span
                      className={clsx(
                        'inline-flex items-center gap-1 text-xs',
                        used.length === 0 ? 'text-warning-fg' : 'text-success-fg'
                      )}
                    >
                      {used.length === 0 ? (
                        <AlertTriangle className='size-3.5' strokeWidth={2} aria-hidden='true' />
                      ) : (
                        <CheckCircle2 className='size-3.5' strokeWidth={2} aria-hidden='true' />
                      )}
                      <span>
                        {used.length === 0
                          ? t('desktop.urls.unused')
                          : t('desktop.urls.used', formatLines(used))}
                      </span>
                    </span>
                  ) : (
                    <span className='inline-flex items-center gap-1 text-xs text-destructive-fg-soft'>
                      <XCircle className='size-3.5' strokeWidth={2} aria-hidden='true' />
                      <span>
                        {t(
                          'desktop.urls.invalid',
                          String(line),
                          t(`desktop.urls.error.${result.reason}`)
                        )}
                      </span>
                    </span>
                  )}
                  {result.ok && result.insecure && (
                    <span className='inline-flex items-center gap-1 text-xs text-warning-fg'>
                      <AlertTriangle className='size-3.5' strokeWidth={2} aria-hidden='true' />
                      <span>{t('desktop.urls.insecure')}</span>
                    </span>
                  )}
                  {editable && (
                    <div className='ml-auto'>
                      <IconButton
                        size='sm'
                        tone='destructive'
                        disabled={disabled}
                        aria-label={t('desktop.urls.remove', raw)}
                        onClick={() => void save(removeExternalLine(asset.externalUrlsText, line))}
                      >
                        <X className='size-3.5' strokeWidth={1.75} />
                      </IconButton>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {editable && (
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className='flex items-start gap-2 pt-1'
          >
            <div className='min-w-0 flex-1'>
              <TextField
                size='sm'
                width='full'
                value={input}
                onChange={(event) => {
                  setInput(event.target.value);
                  setError('');
                }}
                label={t('desktop.urls.input')}
                error={error || undefined}
                disabled={disabled}
                spellCheck={false}
                inputMode='url'
              />
            </div>
            <Button
              type='submit'
              variant='outline'
              size='md'
              disabled={disabled || input.trim() === ''}
              startIcon={<Plus className='size-3.5' strokeWidth={1.75} />}
            >
              {t('desktop.urls.add')}
            </Button>
          </form>
        )}

        {unregistered.length > 0 && (
          <Alert tone='warning' title={t('desktop.urls.unregistered')}>
            <ul className='m-0 mt-1.5 flex list-none flex-col gap-1.5 p-0'>
              {unregistered.map((target) => (
                <li key={target.pattern} className='flex flex-wrap items-center gap-2'>
                  <code className='font-mono text-xs wrap-anywhere'>{target.pattern}</code>
                  <span className='text-xs text-fg-muted'>({formatLines(target.lines)})</span>
                  {editable && (
                    <Button
                      variant='outline'
                      size='sm'
                      disabled={disabled}
                      onClick={() => void addUnregistered(target)}
                    >
                      {t('desktop.urls.add')}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </Alert>
        )}

        <p className='m-0 text-xs text-fg-muted'>{t('desktop.urls.literalNote')}</p>
      </Stack>
    </div>
  );
}
