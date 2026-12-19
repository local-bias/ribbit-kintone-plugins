import { Checkbox, Inline, Stack, Switch } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { TARGET_EVENT_LIST, type TargetEvent } from '@/schema/image';

const targetEventsAtom = getConditionPropertyAtom('targetEvents');
const enableOnMobileAtom = getConditionPropertyAtom('enableOnMobile');

const EVENT_LABEL_MAP: Record<TargetEvent, Parameters<typeof t>[0]> = {
  create: 'config.form.targetEvents.create',
  edit: 'config.form.targetEvents.edit',
  detail: 'config.form.targetEvents.detail',
};

const TargetEventsForm: FC = () => {
  const [targetEvents, setTargetEvents] = useAtom(targetEventsAtom);
  const [enableOnMobile, setEnableOnMobile] = useAtom(enableOnMobileAtom);

  const toggleEvent = (eventType: TargetEvent, checked: boolean) => {
    if (checked) {
      if (!targetEvents.includes(eventType)) {
        setTargetEvents([...targetEvents, eventType]);
      }
    } else {
      setTargetEvents(targetEvents.filter((item) => item !== eventType));
    }
  };

  return (
    <Stack gap='sm'>
      <Inline gap='md'>
        {TARGET_EVENT_LIST.map((eventType) => (
          <Checkbox
            key={eventType}
            checked={targetEvents.includes(eventType)}
            label={t(EVENT_LABEL_MAP[eventType])}
            onCheckedChange={(checked) => toggleEvent(eventType, checked)}
          />
        ))}
      </Inline>
      <Switch
        checked={Boolean(enableOnMobile)}
        onCheckedChange={setEnableOnMobile}
        label={t('config.form.enableOnMobile.label')}
      />
    </Stack>
  );
};

export default TargetEventsForm;
