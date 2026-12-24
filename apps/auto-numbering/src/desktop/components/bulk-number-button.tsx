import { getQueryCondition } from '@konomi-app/kintone-utilities';
import { Alert, Button, Dialog, ProgressBar, Stack } from '@repo/design-system';
import { extractKintoneErrorMessage } from '@repo/utils';
import { ListOrdered } from 'lucide-react';
import { type FC, useEffect, useRef, useState } from 'react';
import { t } from '@/lib/i18n';
import {
  type BulkPlan,
  executeBulkPlan,
  fetchUnnumbered,
  findCreatedTimeFieldCode,
  prepareBulkNumbering,
} from '@/lib/kintone';
import { isDuplicateError } from '@/lib/numbering';
import { toNumberingRule } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

type Phase = 'fetching' | 'review' | 'running' | 'done' | 'error';

const SAMPLE_SIZE = 3;
const MAX_BULK_RETRIES = 3;

const formatBulkError = (error: unknown, appliedCount: number): string => {
  const detail = extractKintoneErrorMessage(error).trim();
  const base = detail ? `${t('desktop.bulk.failed')}: ${detail}` : t('desktop.bulk.failed');
  return appliedCount > 0
    ? `${base}${t('desktop.bulk.partialError', appliedCount.toLocaleString())}`
    : base;
};

type Props = {
  condition: PluginCondition;
  app: string;
  /** 複数条件のボタンを並べる際に識別するための補助ラベル */
  labelSuffix?: string;
};

/**
 * 一覧画面のボタン。CSV の読み込みや API で登録され、番号がないレコードにまとめて番号を付ける。
 */
export const BulkNumberButton: FC<Props> = ({ condition, app, labelSuffix }) => {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('fetching');
  const [plan, setPlan] = useState<BulkPlan>([]);
  const [appliedCount, setAppliedCount] = useState(0);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const sessionRef = useRef(0);
  const busyRef = useRef(false);
  const viewConditionRef = useRef('');
  const dateFieldCodeRef = useRef('');

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sessionRef.current += 1;
    };
  }, []);

  const rule = toNumberingRule(condition);
  const busy = phase === 'fetching' || phase === 'running';

  const buildLatestPlan = async (): Promise<BulkPlan> => {
    const dateFieldCode =
      dateFieldCodeRef.current ||
      condition.baseDateFieldCode ||
      (await findCreatedTimeFieldCode(app));
    dateFieldCodeRef.current = dateFieldCode;
    const found = await fetchUnnumbered({
      app,
      fieldCode: condition.fieldCode,
      dateFieldCode,
      viewCondition: viewConditionRef.current,
    });
    return prepareBulkNumbering({ app, fieldCode: condition.fieldCode, rule, targets: found });
  };

  const handleOpen = async () => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    const session = ++sessionRef.current;
    viewConditionRef.current = getQueryCondition() ?? '';
    dateFieldCodeRef.current = condition.baseDateFieldCode;
    setOpen(true);
    setPhase('fetching');
    setPlan([]);
    setAppliedCount(0);
    setProgress({ done: 0, total: 0 });
    setErrorMessage(null);

    try {
      const latestPlan = await buildLatestPlan();
      if (!mountedRef.current || sessionRef.current !== session) {
        return;
      }
      setPlan(latestPlan);
      setPhase('review');
    } catch (error) {
      if (!mountedRef.current || sessionRef.current !== session) {
        return;
      }
      console.error('[auto-numbering] 番号のないレコードの取得に失敗しました', error);
      setErrorMessage(formatBulkError(error, 0));
      setPhase('error');
    } finally {
      if (sessionRef.current === session) {
        busyRef.current = false;
      }
    }
  };

  const handleRun = async () => {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    const session = ++sessionRef.current;
    setPhase('running');
    setProgress({ done: 0, total: plan.length });
    setErrorMessage(null);

    let totalApplied = 0;
    try {
      for (let attempt = 0; attempt < MAX_BULK_RETRIES; attempt++) {
        const latestPlan = await buildLatestPlan();
        if (!mountedRef.current || sessionRef.current !== session) {
          return;
        }
        if (latestPlan.length === 0) {
          break;
        }
        const batchStartApplied = totalApplied;
        let batchDone = 0;
        try {
          await executeBulkPlan({
            app,
            fieldCode: condition.fieldCode,
            plan: latestPlan,
            onProgress: (done, total) => {
              batchDone = done;
              if (mountedRef.current && sessionRef.current === session) {
                setProgress({ done: batchStartApplied + done, total: batchStartApplied + total });
              }
            },
          });
          totalApplied = batchStartApplied + latestPlan.length;
          break;
        } catch (error) {
          totalApplied = batchStartApplied + batchDone;
          if (isDuplicateError(error, condition.fieldCode) && attempt + 1 < MAX_BULK_RETRIES) {
            continue;
          }
          throw error;
        }
      }
      if (!mountedRef.current || sessionRef.current !== session) {
        return;
      }
      setAppliedCount(totalApplied);
      setPhase('done');
    } catch (error) {
      if (!mountedRef.current || sessionRef.current !== session) {
        return;
      }
      console.error('[auto-numbering] まとめて採番に失敗しました', error);
      setAppliedCount(totalApplied);
      setErrorMessage(formatBulkError(error, totalApplied));
      setPhase('error');
    } finally {
      if (sessionRef.current === session) {
        busyRef.current = false;
      }
    }
  };

  const handleClose = () => {
    if (busy || busyRef.current) {
      return;
    }
    sessionRef.current += 1;
    setOpen(false);
    if (phase === 'done' || (phase === 'error' && appliedCount > 0)) {
      location.reload();
    }
  };

  const samples = plan.slice(0, SAMPLE_SIZE).map((item) => item.value);
  const buttonLabel = labelSuffix
    ? t('desktop.bulk.buttonWithLabel', labelSuffix)
    : t('desktop.bulk.button');
  const showFooter = phase === 'review' || phase === 'done' || phase === 'error';

  return (
    <>
      <Button
        variant='outline'
        size='md'
        startIcon={<ListOrdered className='h-4 w-4' strokeWidth={1.75} aria-hidden='true' />}
        onClick={() => void handleOpen()}
      >
        {buttonLabel}
      </Button>

      <Dialog.Root open={open} dismissible={!busy} onClose={handleClose} size='md'>
        <Dialog.Header closeLabel={t('desktop.bulk.close')}>
          <Dialog.Title>{t('desktop.bulk.title')}</Dialog.Title>
          <Dialog.Description>
            {t('desktop.bulk.description', condition.fieldCode)}
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Body>
          <Stack gap='md'>
            {phase === 'fetching' && (
              <ProgressBar indeterminate label={t('desktop.bulk.fetching')} />
            )}
            {phase === 'review' && (
              <>
                <div className='flex items-baseline gap-2'>
                  <span className='text-sm text-fg-muted'>{t('desktop.bulk.count')}</span>
                  <strong className='text-lg font-semibold tabular-nums text-fg'>
                    {plan.length.toLocaleString()}
                  </strong>
                  <span className='text-sm text-fg-muted'>{t('desktop.bulk.unit')}</span>
                </div>
                {plan.length === 0 ? (
                  <Alert tone='info'>{t('desktop.bulk.empty')}</Alert>
                ) : (
                  <Stack gap='xs'>
                    <div className='text-xs font-semibold text-fg-muted'>
                      {t('desktop.bulk.sample')}
                    </div>
                    <p className='m-0 text-sm tabular-nums text-fg-body'>
                      {samples.join(', ')}
                      {plan.length > samples.length ? ' …' : ''}
                    </p>
                    <p className='m-0 text-xs text-fg-muted'>{t('desktop.bulk.sampleNote')}</p>
                  </Stack>
                )}
              </>
            )}
            {phase === 'running' && (
              <ProgressBar
                indeterminate={progress.total === 0}
                value={
                  progress.total > 0 ? Math.min(100, (progress.done / progress.total) * 100) : 0
                }
                label={t('desktop.bulk.running')}
              />
            )}
            {phase === 'done' && (
              <Alert tone='success'>{t('desktop.bulk.done', appliedCount.toLocaleString())}</Alert>
            )}
            {phase === 'error' && errorMessage && <Alert tone='destructive'>{errorMessage}</Alert>}
          </Stack>
        </Dialog.Body>
        {showFooter && (
          <Dialog.Footer>
            <Button
              variant={phase === 'review' && plan.length > 0 ? 'outline' : 'primary'}
              onClick={handleClose}
            >
              {t('desktop.bulk.close')}
            </Button>
            {phase === 'review' && plan.length > 0 && (
              <Button variant='primary' onClick={() => void handleRun()}>
                {t('desktop.bulk.execute')}
              </Button>
            )}
          </Dialog.Footer>
        )}
      </Dialog.Root>
    </>
  );
};
