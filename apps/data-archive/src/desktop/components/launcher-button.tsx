import { Button } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { Archive } from 'lucide-react';
import { t } from '@/lib/i18n';
import { desktopContextAtom, openWizardAtom } from '../states/wizard';

export default function LauncherButton() {
  const ctx = useAtomValue(desktopContextAtom);
  const openWizard = useSetAtom(openWizardAtom);

  const label = ctx?.condition.buttonLabel.trim() || t('desktop.button.defaultLabel');

  return (
    <span className='ml-2 inline-flex items-center align-middle'>
      <Button
        variant='outline'
        size='sm'
        startIcon={<Archive className='h-4 w-4 text-primary' strokeWidth={1.75} />}
        onClick={() => void openWizard()}
      >
        {label}
      </Button>
    </span>
  );
}
