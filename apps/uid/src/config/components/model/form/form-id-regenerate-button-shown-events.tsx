import { Checkbox, Stack } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { idRegenerateButtonShownEventsAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const IdRegenerateButtonShownEventsForm: FC = () => {
  const [events, setEvents] = useAtom(idRegenerateButtonShownEventsAtom);

  return (
    <Stack gap='xs'>
      <Checkbox
        checked={events.create}
        label={t('config.condition.idRegenerateButtonShownEvents.events.create')}
        onCheckedChange={(checked) => setEvents((prev) => ({ ...prev, create: checked }))}
      />
      <Checkbox
        checked={events.update}
        label={t('config.condition.idRegenerateButtonShownEvents.events.edit')}
        onCheckedChange={(checked) => setEvents((prev) => ({ ...prev, update: checked }))}
      />
    </Stack>
  );
};

export default IdRegenerateButtonShownEventsForm;
