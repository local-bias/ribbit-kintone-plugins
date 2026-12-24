import { Alert, Button, Dialog, ProgressBar, Stack } from '@repo/design-system';
import { extractKintoneErrorMessage } from '@repo/utils';
import { ScanLine } from 'lucide-react';
import { type FC, useRef, useState } from 'react';
import { GUEST_SPACE_ID, PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { getFieldInfos, type SearchHit, searchRecords } from '@/lib/kintone';
import {
  buildCreateUrl,
  buildRecordUrl,
  buildSearchQuery,
  normalizePrefillValue,
  type PendingPrefill,
  prefillStorageKey,
  SEARCH_FIELD_TYPES,
} from '@/lib/scan-plan';
import type { PluginCondition } from '@/schema/plugin-config';
import { ScannerPanel } from './scanner-panel';

type Props = {
  condition: PluginCondition;
  app: string;
  mobile: boolean;
};

type Phase =
  | { kind: 'scanning' }
  | { kind: 'searching'; text: string }
  | { kind: 'notFound'; text: string; prefillValue: string | null }
  | { kind: 'many'; text: string; hits: SearchHit[]; total: number }
  | { kind: 'error'; message: string };

/**
 * 一覧画面に置く読み取りボタン。読み取った値と一致するレコードを探して開く。
 */
export const SearchScanButton: FC<Props> = ({ condition, app, mobile }) => {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);
  const [phase, setPhase] = useState<Phase>({ kind: 'scanning' });
  const requestIdRef = useRef(0);

  const label = condition.buttonLabel.trim() || t('desktop.button.default');
  const urlBase = { origin: location.origin, appId: app, guestSpaceId: GUEST_SPACE_ID, mobile };

  const closeDialog = () => {
    requestIdRef.current += 1;
    setOpen(false);
  };

  const startScan = () => {
    requestIdRef.current += 1;
    setPhase({ kind: 'scanning' });
    setSession((value) => value + 1);
    setOpen(true);
  };

  const handleResult = async (text: string) => {
    const requestId = ++requestIdRef.current;
    setPhase({ kind: 'searching', text });
    try {
      const fields = await getFieldInfos(app);
      if (requestIdRef.current !== requestId) {
        return;
      }
      const field = fields[condition.searchFieldCode];
      if (!field) {
        throw new Error(t('desktop.search.missingField', condition.searchFieldCode));
      }
      if (!(SEARCH_FIELD_TYPES as readonly string[]).includes(field.type)) {
        throw new Error(t('desktop.search.unsupportedField', condition.searchFieldCode));
      }
      const prefillValue = normalizePrefillValue(field.type, text);
      const query = buildSearchQuery({
        fieldCode: condition.searchFieldCode,
        fieldType: field.type,
        value: text,
      });
      if (query === null) {
        setPhase({ kind: 'notFound', text, prefillValue });
        return;
      }
      const { hits, total } = await searchRecords({ app, query });
      if (requestIdRef.current !== requestId) {
        return;
      }
      if (hits.length === 0) {
        setPhase({ kind: 'notFound', text, prefillValue });
        return;
      }
      if (total === 1 && hits[0]) {
        location.href = buildRecordUrl({ ...urlBase, recordId: hits[0].id });
        return;
      }
      setPhase({ kind: 'many', text, hits, total });
    } catch (error) {
      if (requestIdRef.current !== requestId) {
        return;
      }
      console.error('[barcode-scanner] レコードの検索に失敗しました', error);
      setPhase({
        kind: 'error',
        message: `${t('desktop.search.failed')}: ${extractKintoneErrorMessage(error)}`,
      });
    }
  };

  const handleCreate = (value: string) => {
    const prefill: PendingPrefill = {
      appId: app,
      fieldCode: condition.searchFieldCode,
      value,
      createdAt: Date.now(),
    };
    try {
      sessionStorage.setItem(prefillStorageKey(PLUGIN_ID), JSON.stringify(prefill));
    } catch {
      // 保存できなくても作成画面は開く（値は手で入れてもらう）
    }
    location.href = buildCreateUrl(urlBase);
  };

  const showFooter = phase.kind === 'notFound' || phase.kind === 'many' || phase.kind === 'error';

  return (
    <>
      <Button
        variant='outline'
        size='md'
        startIcon={<ScanLine className='h-4 w-4' strokeWidth={1.75} aria-hidden='true' />}
        onClick={startScan}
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
          {phase.kind === 'searching' && (
            <ProgressBar indeterminate label={t('desktop.search.searching', phase.text)} />
          )}
          {phase.kind === 'notFound' && (
            <Stack gap='sm'>
              <Alert tone='info'>{t('desktop.search.notFound', phase.text)}</Alert>
              {condition.createWhenNotFound && phase.prefillValue !== null && (
                <div>
                  <Button
                    variant='primary'
                    onClick={() => {
                      if (phase.prefillValue !== null) {
                        handleCreate(phase.prefillValue);
                      }
                    }}
                  >
                    {t('desktop.search.create')}
                  </Button>
                </div>
              )}
            </Stack>
          )}
          {phase.kind === 'many' && (
            <Stack gap='sm'>
              <Alert tone='info'>
                {t('desktop.search.many', phase.text, phase.total.toLocaleString())}
              </Alert>
              <ul className='m-0 flex list-none flex-wrap gap-2 p-0'>
                {phase.hits.map((hit) => (
                  <li key={hit.id}>
                    <a
                      className='text-sm text-primary underline'
                      href={buildRecordUrl({ ...urlBase, recordId: hit.id })}
                    >
                      {t('desktop.search.record', hit.label)}
                    </a>
                  </li>
                ))}
              </ul>
              {phase.total > phase.hits.length && (
                <p className='m-0 text-xs text-fg-muted'>
                  {t('desktop.search.more', (phase.total - phase.hits.length).toLocaleString())}
                </p>
              )}
            </Stack>
          )}
          {phase.kind === 'error' && <Alert tone='destructive'>{phase.message}</Alert>}
        </Dialog.Body>
        {showFooter && (
          <Dialog.Footer>
            <Button variant='outline' onClick={startScan}>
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
