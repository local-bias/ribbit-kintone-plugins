import { ConfigFooter, ConfirmDialog } from '@repo/design-system';
import { loadingAtom } from '@repo/jotai';
import { useAtomValue, useSetAtom } from 'jotai';
import { useCallback, useRef, useState } from 'react';
import { importConfigAtom, saveConfigAtom } from '@/config/states/ai';
import { exportPluginConfigAtom, handlePluginConfigResetAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

export default function Footer() {
  const saving = useAtomValue(loadingAtom);
  const save = useSetAtom(saveConfigAtom);
  const reset = useSetAtom(handlePluginConfigResetAtom);
  const exportConfig = useSetAtom(exportPluginConfigAtom);
  const importConfig = useSetAtom(importConfigAtom);

  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);

  const confirmDestination = useCallback(
    (url: string) =>
      new Promise<boolean>((resolve) => {
        resolveRef.current?.(false);
        resolveRef.current = resolve;
        setPendingUrl(url);
      }),
    []
  );

  const closeConfirm = (confirmed: boolean) => {
    resolveRef.current?.(confirmed);
    resolveRef.current = null;
    setPendingUrl(null);
  };

  return (
    <>
      <ConfigFooter
        saving={saving}
        onSave={() => save(confirmDestination)}
        onExport={exportConfig}
        onImport={importConfig}
        onReset={reset}
        labels={{
          save: t('common.config.button.save'),
          back: t('common.config.button.return'),
          moreActions: t('config.footer.moreActions'),
          exportConfig: t('config.footer.export'),
          importConfig: t('config.footer.import'),
          resetConfig: t('config.footer.reset'),
          resetDialogTitle: t('config.footer.resetTitle'),
          resetDialogMessage: t('config.footer.resetMessage'),
          resetCancel: t('desktop.common.cancel'),
          resetConfirm: t('config.footer.resetConfirm'),
          closeDialog: t('desktop.panel.close'),
        }}
      />
      <ConfirmDialog
        open={pendingUrl !== null}
        title={t('config.ai.apiKey')}
        description={pendingUrl ? t('config.ai.confirmDestination', pendingUrl) : undefined}
        confirmLabel={t('common.config.button.save')}
        cancelLabel={t('desktop.common.cancel')}
        closeLabel={t('desktop.panel.close')}
        tone='primary'
        onClose={() => closeConfirm(false)}
        onConfirm={() => closeConfirm(true)}
      />
    </>
  );
}
