import { Stack, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
import {
  confirmsRescheduleState,
  enablesDragAndDropState,
  preventsOverlapState,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';

/** カレンダー上でのドラッグ&ドロップ操作の設定 */
export default function FormInteraction() {
  const [enablesDragAndDrop, setEnablesDragAndDrop] = useAtom(enablesDragAndDropState);
  const [confirmsReschedule, setConfirmsReschedule] = useAtom(confirmsRescheduleState);
  const [preventsOverlap, setPreventsOverlap] = useAtom(preventsOverlapState);

  return (
    <Stack gap='xs'>
      <SwitchRow
        label={t('config.form.enablesDragAndDrop')}
        checked={enablesDragAndDrop}
        onCheckedChange={setEnablesDragAndDrop}
      />
      <SwitchRow
        label={t('config.form.confirmsReschedule')}
        checked={confirmsReschedule}
        onCheckedChange={setConfirmsReschedule}
        disabled={!enablesDragAndDrop}
      />
      <SwitchRow
        label={t('config.form.preventsOverlap')}
        checked={preventsOverlap}
        onCheckedChange={setPreventsOverlap}
      />
    </Stack>
  );
}
