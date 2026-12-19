import { manager } from '@/lib/event-manager';
import { restorePluginConfig } from '@/lib/plugin';
import { applyConditionToEvent, buildRegisteredEvents } from './common-actions';

const { config: storage } = restorePluginConfig();

for (const condition of storage.conditions) {
  const events = buildRegisteredEvents(condition);
  if (events.length === 0) {
    continue;
  }

  process.env.NODE_ENV === 'development' && console.log('events', events);

  manager.addChangeEvents(events, (event) => {
    applyConditionToEvent({
      record: event.record,
      eventType: event.type,
      changes: event.changes,
      condition,
    });
    return event;
  });
}
