import { Alert, Button, Inline, TextField } from '@repo/design-system';
import { clsx } from 'clsx';
import { type MouseEvent, type ReactNode, useState } from 'react';
import { t } from '@/lib/i18n';
import type { DiffLine } from '@/lib/line-diff';
import type { AssetScope } from '@/schema/asset';
import { isTrustedEvent } from '../use-edit-action';

/**
 * 書き込みの承認カードで共通に使う部品
 *
 * @see docs/06-ui.md 6章、docs/07-ai-tools.md 5章
 */

/** 承認カードの枠。承認待ちであることを色だけに頼らず、見出しで示す */
export function ApprovalFrame(props: { 'aria-label': string; children: ReactNode }) {
  return (
    <section
      aria-label={props['aria-label']}
      className='flex shrink-0 flex-col gap-3 rounded-surface border border-warning-border border-l-2 border-l-warning bg-warning-wash p-4 text-sm text-fg shadow-elev-1 wrap-anywhere'
    >
      {props.children}
    </section>
  );
}

export const scopeLabel = (scope: AssetScope): string =>
  t(scope === 'public' ? 'desktop.row.scope.public' : 'desktop.row.scope.private');

/** 保存できない理由(承認しても保存されず、理由がAIへ返る) */
export function Blockers(props: { items: readonly string[] }) {
  if (props.items.length === 0) return null;
  return (
    <Alert tone='destructive' title={t('desktop.chat.write.blockers')}>
      <ul className='m-0 pl-4.5'>
        {props.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </Alert>
  );
}

/** 保存はするが、利用者に確かめてほしいこと(危険なパターン・不要な権限など) */
export function Warnings(props: { items: readonly string[] }) {
  if (props.items.length === 0) return null;
  return (
    <Alert tone='warning' title={t('desktop.chat.write.warnings')}>
      <ul className='m-0 pl-4.5'>
        {props.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </Alert>
  );
}

/** 行単位の差分。追加・削除は色に加えて行頭の`+`/`-`で示す */
export function DiffView(props: { lines: readonly DiffLine[]; label: string }) {
  return (
    <section
      aria-label={props.label}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: キーボードで長い差分を横・縦スクロールできるようにする
      tabIndex={0}
      className='max-h-96 overflow-auto rounded-control border border-hairline bg-surface focus-visible:outline-none focus-visible:shadow-focus'
    >
      <pre className='m-0 font-mono text-xs leading-[1.6] [tab-size:2]'>
        <code className='block min-w-max'>
          {props.lines.map((line) => (
            <span
              key={`${line.type}-${'before' in line ? line.before : ''}-${'after' in line ? line.after : ''}`}
              className={clsx(
                'flex pr-3 whitespace-pre',
                line.type === 'added' && 'bg-success-wash text-success-fg',
                line.type === 'removed' && 'bg-destructive-wash text-destructive-fg-soft',
                line.type === 'same' && 'text-fg-muted'
              )}
            >
              <span
                aria-hidden='true'
                className='inline-block w-7 shrink-0 text-center select-none'
              >
                {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
              </span>
              <span>{line.text}</span>
            </span>
          ))}
        </code>
      </pre>
    </section>
  );
}

/**
 * 承認・却下のボタンと却下の理由
 *
 * 承認はアセットのコードが`.click()`で押せないよう、利用者の操作(`isTrusted`)だけを受け付ける
 */
export function ApprovalActions(props: {
  approveLabel: string;
  ready: boolean;
  onApprove: () => void;
  onDeny: (reason: string) => void;
  /** 承認と却下のあいだに置く操作(プレビュー・代わりに無効にする など) */
  extra?: ReactNode;
  /** 削除などの破壊的承認では destructive ボタンを使用 */
  destructive?: boolean;
}) {
  const [reason, setReason] = useState('');
  return (
    <>
      <TextField
        size='sm'
        width='full'
        label={t('desktop.chat.write.reason')}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        maxLength={200}
      />
      <Inline gap='xs'>
        <Button
          variant={props.destructive ? 'destructive' : 'primary'}
          size='sm'
          disabled={!props.ready}
          onClick={(event: MouseEvent) => {
            if (isTrustedEvent(event) && props.ready) props.onApprove();
          }}
        >
          {props.approveLabel}
        </Button>
        {props.extra}
        <Button variant='outline' size='sm' onClick={() => props.onDeny(reason)}>
          {t('desktop.chat.write.deny')}
        </Button>
      </Inline>
    </>
  );
}
