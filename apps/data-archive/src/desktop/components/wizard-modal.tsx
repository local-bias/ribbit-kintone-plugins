import { Button, Dialog, Inline, StepIndicator } from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Archive, ArrowLeft, ArrowRight, Download } from 'lucide-react';
import { supportsFileSystemAccess } from '@/archive-writer';
import { t } from '@/lib/i18n';
import {
  archivePlanAtom,
  closeWizardAtom,
  discoveryStatusAtom,
  exportRunningAtom,
  exportStartingAtom,
  modalOpenAtom,
  startExportAtom,
  type WizardStep,
  wizardStepAtom,
} from '../states/wizard';
import StepConfirm from './step-confirm';
import StepDone from './step-done';
import StepProgress from './step-progress';
import StepSelect from './step-select';

const STEPS: Array<{ key: WizardStep; labelKey: Parameters<typeof t>[0] }> = [
  { key: 'select', labelKey: 'desktop.step.select' },
  { key: 'confirm', labelKey: 'desktop.step.confirm' },
  { key: 'progress', labelKey: 'desktop.step.progress' },
  { key: 'done', labelKey: 'desktop.step.done' },
];

export default function WizardModal() {
  const open = useAtomValue(modalOpenAtom);
  const [step, setStep] = useAtom(wizardStepAtom);
  const discoveryStatus = useAtomValue(discoveryStatusAtom);
  const plan = useAtomValue(archivePlanAtom);
  const exportRunning = useAtomValue(exportRunningAtom);
  const exportStarting = useAtomValue(exportStartingAtom);
  const isBusy = exportRunning || exportStarting;
  const closeWizard = useSetAtom(closeWizardAtom);
  const startExport = useSetAtom(startExportAtom);

  const canProceedToConfirm =
    discoveryStatus === 'ready' && plan !== null && plan.selectedNodes.length > 0;
  const fsSupported = supportsFileSystemAccess();

  return (
    <Dialog.Root open={open} onClose={closeWizard} dismissible={!isBusy} size='lg'>
      <Dialog.Header
        closeLabel={t('desktop.action.close')}
        icon={<Archive className='h-5 w-5' strokeWidth={1.75} />}
      >
        <Dialog.Title>{t('desktop.modal.title')}</Dialog.Title>
        <Dialog.Description>{t('desktop.modal.subtitle')}</Dialog.Description>
      </Dialog.Header>

      <StepIndicator
        steps={STEPS.map((item) => ({ key: item.key, label: t(item.labelKey) }))}
        currentKey={step}
      />

      <Dialog.Body>
        {step === 'select' && <StepSelect />}
        {step === 'confirm' && <StepConfirm />}
        {step === 'progress' && <StepProgress />}
        {step === 'done' && <StepDone />}
      </Dialog.Body>

      <Dialog.Footer align='between'>
        <div>
          {step === 'confirm' && (
            <Button
              variant='outline'
              size='sm'
              disabled={isBusy}
              startIcon={<ArrowLeft className='h-3.5 w-3.5' strokeWidth={1.75} />}
              onClick={() => setStep('select')}
            >
              {t('desktop.action.back')}
            </Button>
          )}
        </div>

        <Inline gap='xs'>
          {step !== 'progress' && (
            <Button variant='outline' size='sm' disabled={isBusy} onClick={() => closeWizard()}>
              {t('desktop.action.close')}
            </Button>
          )}

          {step === 'select' && (
            <Button
              variant='primary'
              size='sm'
              disabled={!canProceedToConfirm}
              endIcon={<ArrowRight className='h-3.5 w-3.5' strokeWidth={1.75} />}
              onClick={() => setStep('confirm')}
            >
              {t('desktop.action.nextConfirm')}
            </Button>
          )}

          {step === 'confirm' && (
            <Button
              variant='primary'
              size='sm'
              loading={isBusy}
              startIcon={<Download className='h-3.5 w-3.5' strokeWidth={1.75} />}
              onClick={() => void startExport()}
            >
              {fsSupported
                ? t('desktop.action.startExport')
                : t('desktop.action.startExportFallback')}
            </Button>
          )}
        </Inline>
      </Dialog.Footer>
    </Dialog.Root>
  );
}
