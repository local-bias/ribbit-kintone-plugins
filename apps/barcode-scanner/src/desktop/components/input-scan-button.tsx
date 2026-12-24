import { Alert, Button, Dialog, ProgressBar, Stack } from '@repo/design-system';
import { extractKintoneErrorMessage } from '@repo/utils';
import { ScanLine } from 'lucide-react';
import { type FC, useRef, useState } from 'react';
import { t } from '@/lib/i18n';
import { applyFieldUpdates, getFieldInfos } from '@/lib/kintone';
import { planFieldUpdates } from '@/lib/scan-plan';
import type { PluginCondition } from '@/schema/plugin-config';
import { ScannerPanel } from './scanner-panel';

type Props = {
  condition: PluginCondition;
  app: string;
  eventType: string;
};

type OutcomeMessage = { id: string; text: string };

type Phase =
  | { kind: 'scanning' }
  | { kind: 'applying'; text: string }
  | { kind: 'outcome'; tone: 'success' | 'warning' | 'destructive'; messages: OutcomeMessage[] };

/**
 * 作成・編集画面に置く読み取りボタン。読み取った値を入力中のレコードに入れる。
 * すべて入れられたときはすぐ閉じ、入れられなかったものがあれば理由を見せる。
 */
export const InputScanButton: FC<Props> = ({ condition, app, eventType }) => {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);
  const [phase, setPhase] = useState<Phase>({ kind: 'scanning' });
  const requestIdRef = useRef(0);

  const label = condition.buttonLabel.trim() || t('desktop.button.default');

  const closeDialog = () => {
    requestIdRef.current += 1;
    setOpen(false);
  };

  const handleOpen = () => {
    requestIdRef.current += 1;
    setPhase({ kind: 'scanning' });
    setSession((value) => value + 1);
    setOpen(true);
  };

  const handleResult = async (text: string) => {
    const requestId = ++requestIdRef.current;
    setPhase({ kind: 'applying', text });
    try {
      const fields = await getFieldInfos(app);
      if (requestIdRef.current !== requestId) {
        return;
      }
      const plan = planFieldUpdates({
        text,
        separator: condition.separator,
        targets: condition.targets,
        fields,
      });
      applyFieldUpdates(eventType, plan.updates);

      const warnings: OutcomeMessage[] = [
        ...plan.skipped.map((skip, index) => ({
          id: `skip-${skip.fieldCode}-${skip.reason}-${index}`,
          text:
            skip.reason === 'notNumber'
              ? t('desktop.input.notNumber', skip.fieldCode)
              : skip.reason === 'missing'
                ? t('desktop.input.missing', skip.fieldCode)
                : t('desktop.input.unsupported', skip.fieldCode),
        })),
        ...(plan.extraParts > 0
          ? [{ id: 'extra', text: t('desktop.input.extra', String(plan.extraParts)) }]
          : []),
      ];
      if (warnings.length === 0) {
        closeDialog();
        return;
      }
      setPhase({
        kind: 'outcome',
        tone: plan.updates.length > 0 ? 'warning' : 'destructive',
        messages: [
          ...(plan.updates.length > 0 ? [{ id: 'done', text: t('desktop.input.done', text) }] : []),
          ...warnings,
        ],
      });
    } catch (error) {
      if (requestIdRef.current !== requestId) {
        return;
      }
      console.error('[barcode-scanner] フィールドへの入力に失敗しました', error);
      setPhase({
        kind: 'outcome',
        tone: 'destructive',
        messages: [
          {
            id: 'failed',
            text: `${t('desktop.input.failed')}: ${extractKintoneErrorMessage(error)}`,
          },
        ],
      });
    }
  };

  return (
    <>
      <Button
        variant='outline'
        size='md'
        startIcon={<ScanLine className='h-4 w-4' strokeWidth={1.75} aria-hidden='true' />}
        onClick={handleOpen}
      >
        {label}
      </Button>

      <Dialog.Root open={open} onClose={closeDialog} size='md'>
        <Dialog.Header closeLabel={t('desktop.dialog.close')}>
          <Dialog.Title>{t('desktop.dialog.title')}</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body>
          {phase.kind === 'scanning' && open && (
            <ScannerPanel
              key={session}
              kind={condition.codeKind}
              allowManualInput={condition.allowManualInput}
              onResult={(text) => void handleResult(text)}
            />
          )}
          {phase.kind === 'applying' && (
            <ProgressBar indeterminate label={t('desktop.input.applying', phase.text)} />
          )}
          {phase.kind === 'outcome' && (
            <Stack gap='sm'>
              {phase.messages.map((message) => (
                <Alert key={message.id} tone={phase.tone}>
                  {message.text}
                </Alert>
              ))}
            </Stack>
          )}
        </Dialog.Body>
        {phase.kind === 'outcome' && (
          <Dialog.Footer>
            <Button variant='outline' onClick={handleOpen}>
              {t('desktop.search.retry')}
            </Button>
            <Button variant='primary' onClick={closeDialog}>
              {t('desktop.dialog.close')}
            </Button>
          </Dialog.Footer>
        )}
      </Dialog.Root>
    </>
  );
};
