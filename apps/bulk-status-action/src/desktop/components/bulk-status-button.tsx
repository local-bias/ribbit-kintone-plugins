import { getAppId, getQueryCondition } from '@konomi-app/kintone-utilities';
import {
  Alert,
  Button,
  Combobox,
  type ComboboxOption,
  Dialog,
  ProgressBar,
  Stack,
  TextField,
} from '@repo/design-system';
import { extractKintoneErrorMessage } from '@repo/utils';
import { ArrowRightLeft } from 'lucide-react';
import { type FC, useState } from 'react';
import { t } from '@/lib/i18n';
import {
  executeStatusAction,
  fetchStatusMeta,
  fetchTargetRecords,
  type StatusMeta,
} from '@/lib/kintone';
import {
  buildTargetQuery,
  extractRecordIds,
  filterAllowedActions,
  getActionKey,
  getExecuteBlockReason,
  needsAssigneeSelection,
  type StatusActionLike,
  stateHasAssignee,
} from '@/lib/status-action';
import type { PluginCondition } from '@/schema/plugin-config';

type Phase = 'loading' | 'select' | 'fetching' | 'review' | 'running' | 'done' | 'error';

type Target = {
  action: StatusActionLike;
  ids: number[];
  sampleNumbers: string[];
};

const SAMPLE_SIZE = 10;

type Props = {
  condition: PluginCondition;
};

export const BulkStatusButton: FC<Props> = ({ condition }) => {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('loading');
  const [app, setApp] = useState('');
  const [viewCondition, setViewCondition] = useState('');
  const [meta, setMeta] = useState<StatusMeta | null>(null);
  const [actionKey, setActionKey] = useState('');
  const [target, setTarget] = useState<Target | null>(null);
  const [assigneeInput, setAssigneeInput] = useState('');
  const [countInput, setCountInput] = useState('');
  const [doneCount, setDoneCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const label = condition.buttonLabel.trim() || t('desktop.button.default');
  const busy = phase === 'loading' || phase === 'fetching' || phase === 'running';
  const actions = meta ? filterAllowedActions(meta.actions, condition) : [];

  const fail = (message: string, error: unknown) => {
    console.error(`[bulk-status-action] ${message}`, error);
    setErrorMessage(`${message}: ${extractKintoneErrorMessage(error)}`);
    setPhase('error');
  };

  const handleOpen = async () => {
    setOpen(true);
    setPhase('loading');
    setMeta(null);
    setActionKey('');
    setTarget(null);
    setAssigneeInput('');
    setCountInput('');
    setDoneCount(0);
    setErrorMessage(null);
    try {
      const appId = getAppId();
      if (!appId) {
        throw new Error('アプリ ID を取得できませんでした');
      }
      setApp(String(appId));
      setViewCondition(getQueryCondition() ?? '');
      setMeta(await fetchStatusMeta({ app: appId }));
      setPhase('select');
    } catch (error) {
      fail(t('desktop.error.load'), error);
    }
  };

  const handleActionChange = async (key: string) => {
    setActionKey(key);
    setTarget(null);
    setAssigneeInput('');
    setCountInput('');
    const action = actions.find((item) => getActionKey(item) === key);
    if (!action || !meta?.statusFieldCode) {
      setPhase('select');
      return;
    }
    setPhase('fetching');
    try {
      const query = buildTargetQuery({
        viewCondition,
        statusFieldCode: meta.statusFieldCode,
        assigneeFieldCode: meta.assigneeFieldCode,
        action,
        fromStateHasAssignee: stateHasAssignee(meta.states[action.from]),
      });
      const records = await fetchTargetRecords({
        app,
        query,
        recordNumberFieldCode: meta.recordNumberFieldCode,
      });
      const numberCode = meta.recordNumberFieldCode;
      setTarget({
        action,
        ids: extractRecordIds(records),
        sampleNumbers: records
          .slice(0, SAMPLE_SIZE)
          .map((record) => String((numberCode ? record[numberCode] : record.$id)?.value ?? ''))
          .filter(Boolean),
      });
      setPhase('review');
    } catch (error) {
      fail(t('desktop.error.fetch'), error);
    }
  };

  const handleExecute = async () => {
    if (!target) {
      return;
    }
    setPhase('running');
    setDoneCount(0);
    try {
      await executeStatusAction({
        app,
        ids: target.ids,
        actionName: target.action.name,
        assignee: assigneeRequired ? assigneeInput : undefined,
        onProgress: setDoneCount,
      });
      setDoneCount(target.ids.length);
      setPhase('done');
    } catch (error) {
      console.error('[bulk-status-action] 実行に失敗しました', error);
      setErrorMessage(extractKintoneErrorMessage(error));
      setPhase('error');
    }
  };

  const handleClose = () => {
    if (busy) {
      return;
    }
    const shouldReload = phase === 'done' || (phase === 'error' && doneCount > 0);
    setOpen(false);
    if (shouldReload) {
      location.reload();
    }
  };

  const targetCount = target?.ids.length ?? 0;
  const nextState = target && meta ? meta.states[target.action.to] : undefined;
  const assigneeRequired = needsAssigneeSelection(nextState);
  const blockReason = getExecuteBlockReason({
    targetCount,
    maxRecords: condition.maxRecords,
    countConfirmationRequired: condition.countConfirmationRequired,
    countInput,
    assigneeRequired,
    assigneeInput,
  });
  const percent = targetCount > 0 ? Math.min(100, Math.round((doneCount / targetCount) * 100)) : 0;
  const actionOptions: ComboboxOption[] = actions.map((action) => ({
    value: getActionKey(action),
    label: action.name,
    meta: `${action.from} → ${action.to}`,
  }));
  const showSelector = phase === 'select' || phase === 'fetching' || phase === 'review';

  return (
    <>
      <Button
        variant='outline'
        size='md'
        startIcon={<ArrowRightLeft className='h-4 w-4' strokeWidth={1.75} aria-hidden='true' />}
        onClick={() => void handleOpen()}
      >
        {label}
      </Button>

      <Dialog.Root open={open} dismissible={!busy} onClose={handleClose} size='md'>
        <Dialog.Header closeLabel={t('desktop.dialog.close')}>
          <Dialog.Title>{t('desktop.dialog.title')}</Dialog.Title>
          <Dialog.Description>{t('desktop.dialog.description')}</Dialog.Description>
        </Dialog.Header>

        <Dialog.Body>
          <Stack gap='md'>
            {phase === 'loading' && <ProgressBar indeterminate label={t('desktop.loading')} />}

            {showSelector && meta && !meta.enabled && (
              <Alert tone='warning'>{t('desktop.disabled')}</Alert>
            )}
            {showSelector && meta?.enabled && actions.length === 0 && (
              <Alert tone='warning'>{t('desktop.noActions')}</Alert>
            )}

            {showSelector && meta?.enabled && actions.length > 0 && (
              <Combobox
                label={t('desktop.action.label')}
                placeholder={t('desktop.action.placeholder')}
                options={actionOptions}
                value={actionKey}
                clearable={false}
                disabled={phase === 'fetching'}
                width='full'
                onChange={(value) => void handleActionChange(value)}
              />
            )}

            {phase === 'fetching' && (
              <ProgressBar indeterminate label={t('desktop.fetch.progress')} />
            )}

            {phase === 'review' && target && (
              <>
                <div className='flex items-baseline gap-2'>
                  <span className='text-sm text-fg-muted'>{t('desktop.review.count')}</span>
                  <strong className='text-2xl tabular-nums text-fg'>
                    {targetCount.toLocaleString()}
                  </strong>
                  <span className='text-sm text-fg-muted'>{t('desktop.review.unit')}</span>
                </div>
                <p className='m-0 text-xs text-fg-muted'>
                  {t('desktop.review.condition', target.action.from)}{' '}
                  {t('desktop.review.assigneeNote')}
                </p>

                {targetCount === 0 && <Alert tone='info'>{t('desktop.review.empty')}</Alert>}
                {targetCount > 0 && viewCondition.trim() === '' && (
                  <Alert tone='warning'>{t('desktop.review.noFilter', target.action.from)}</Alert>
                )}
                {blockReason === 'overLimit' && (
                  <Alert tone='destructive'>
                    {t('desktop.review.overLimit', condition.maxRecords.toLocaleString())}
                  </Alert>
                )}

                {targetCount > 0 && target.sampleNumbers.length > 0 && (
                  <div>
                    <div className='mb-1 text-xs font-semibold text-fg-muted'>
                      {t('desktop.review.sample')}
                    </div>
                    <p className='m-0 text-sm tabular-nums text-fg-body'>
                      {target.sampleNumbers.join(', ')}
                      {targetCount > target.sampleNumbers.length ? ' …' : ''}
                    </p>
                  </div>
                )}

                {targetCount > 0 && blockReason !== 'overLimit' && assigneeRequired && (
                  <TextField
                    label={t('desktop.assignee.label')}
                    value={assigneeInput}
                    autoComplete='off'
                    width='md'
                    helperText={t('desktop.assignee.helper', target.action.to)}
                    onChange={(event) => setAssigneeInput(event.target.value)}
                  />
                )}

                {targetCount > 0 &&
                  blockReason !== 'overLimit' &&
                  condition.countConfirmationRequired && (
                    <TextField
                      label={t('desktop.confirm.label')}
                      value={countInput}
                      inputMode='numeric'
                      autoComplete='off'
                      width='sm'
                      helperText={t('desktop.confirm.helper')}
                      onChange={(event) => setCountInput(event.target.value)}
                    />
                  )}
              </>
            )}

            {phase === 'running' && (
              <ProgressBar
                value={percent}
                label={t('desktop.execute.progress')}
                detail={`${doneCount.toLocaleString()} / ${targetCount.toLocaleString()}`}
              />
            )}

            {phase === 'done' && target && (
              <Alert tone='success'>
                {t('desktop.done.title', targetCount.toLocaleString(), target.action.to)}
              </Alert>
            )}

            {phase === 'error' && (
              <Alert tone='destructive' title={t('desktop.error.title')}>
                <Stack gap='xs'>
                  {errorMessage && <span>{errorMessage}</span>}
                  {doneCount > 0 && (
                    <span>{t('desktop.error.partial', doneCount.toLocaleString())}</span>
                  )}
                </Stack>
              </Alert>
            )}
          </Stack>
        </Dialog.Body>

        <Dialog.Footer>
          {phase === 'done' || phase === 'error' ? (
            <Button variant='primary' onClick={handleClose}>
              {phase === 'done' ? t('desktop.done.reload') : t('desktop.dialog.close')}
            </Button>
          ) : (
            <>
              <Button variant='outline' disabled={busy} onClick={handleClose}>
                {t('desktop.dialog.cancel')}
              </Button>
              {(phase === 'review' || phase === 'running') && target && (
                <Button
                  variant='primary'
                  loading={phase === 'running'}
                  disabled={blockReason !== null}
                  onClick={() => void handleExecute()}
                >
                  {t('desktop.execute.button', targetCount.toLocaleString(), target.action.name)}
                </Button>
              )}
            </>
          )}
        </Dialog.Footer>
      </Dialog.Root>
    </>
  );
};
