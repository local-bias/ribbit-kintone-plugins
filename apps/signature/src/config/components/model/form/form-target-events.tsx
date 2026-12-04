import { Checkbox, FormControlLabel, FormGroup } from '@mui/material';
import { JotaiSwitch } from '@repo/jotai';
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
    <div className='flex flex-col gap-3'>
      <FormGroup row>
        {TARGET_EVENT_LIST.map((eventType) => (
          <FormControlLabel
            key={eventType}
            control={
              <Checkbox
                checked={targetEvents.includes(eventType)}
                onChange={(e) => toggleEvent(eventType, e.target.checked)}
              />
            }
            label={t(EVENT_LABEL_MAP[eventType])}
          />
        ))}
      </FormGroup>
      <div>
        <JotaiSwitch atom={enableOnMobileAtom} label={t('config.form.enableOnMobile.label')} />
      </div>
    </div>
  );
};

export default TargetEventsForm;
