import { CollapsibleCard, FormSection, Inline, Stack, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import {
  enablesAllDayState,
  enablesBackgroundEventState,
  enablesNoteState,
  enablesRecurrenceState,
  scrollsToNowState,
  showsLegendState,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';
import DeleteButton from './condition-delete-button';
import CreateNewView from './create-new-view';
import FormAllday from './form-allday';
import FormAssignee from './form-assignee';
import FormBackgroundEvent from './form-background-event';
import FormCategory from './form-category';
import FormColors from './form-colors';
import DaysOfWeekForm from './form-days-of-week';
import FormDisplayTitle from './form-display-title';
import FormEditMode from './form-edit-mode';
import FirstDayForm from './form-first-day';
import FormInitialView from './form-initial-view';
import FormInteraction from './form-interaction';
import FormNote from './form-note';
import FormRecurrence from './form-recurrence';
import FormScheduleEnd from './form-schedule-end';
import FormScheduleStart from './form-schedule-start';
import FormScheduleTitle from './form-schedule-title';
import FormSlotDuration from './form-slot-duration';
import FormSlotMinmax from './form-slot-minmax';
import FormSort from './form-sort';
import FormView from './form-view';
import FormVisibleViews from './form-visible-views';

const Component: FC = () => {
  const [enablesAllDay, setEnablesAllDay] = useAtom(enablesAllDayState);
  const [enablesNote, setEnablesNote] = useAtom(enablesNoteState);
  const [enablesRecurrence, setEnablesRecurrence] = useAtom(enablesRecurrenceState);
  const [scrollsToNow, setScrollsToNow] = useAtom(scrollsToNowState);
  const [showsLegend, setShowsLegend] = useAtom(showsLegendState);
  const [enablesBackgroundEvent, setEnablesBackgroundEvent] = useAtom(enablesBackgroundEventState);

  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.section.viewSettings.title')}
        description={t('config.section.viewSettings.description')}
      >
        <Inline gap='md' wrap align='center'>
          <FormView />
          <CreateNewView />
        </Inline>
      </FormSection>

      <FormSection
        title={t('config.section.editMode.title')}
        description={
          <Stack gap='xs'>
            <span>{t('config.section.editMode.description')}</span>
            <span>{t('config.section.editMode.description2')}</span>
          </Stack>
        }
      >
        <FormEditMode />
      </FormSection>

      <FormSection
        title={t('config.section.scheduleTitle.title')}
        description={
          <Stack gap='xs'>
            <span>{t('config.section.scheduleTitle.description')}</span>
            <span>{t('config.section.scheduleTitle.description2')}</span>
          </Stack>
        }
      >
        <FormScheduleTitle />
      </FormSection>

      <FormSection
        title={t('config.section.displayTitle.title')}
        description={
          <Stack gap='xs'>
            <span>{t('config.section.displayTitle.description')}</span>
            <span>{t('config.section.displayTitle.description2')}</span>
          </Stack>
        }
      >
        <FormDisplayTitle />
      </FormSection>

      <FormSection
        title={t('config.section.scheduleStart.title')}
        description={
          <Stack gap='xs'>
            <span>{t('config.section.scheduleStart.description')}</span>
            <span>{t('config.section.scheduleStart.description2')}</span>
          </Stack>
        }
      >
        <FormScheduleStart />
      </FormSection>

      <FormSection
        title={t('config.section.scheduleEnd.title')}
        description={
          <Stack gap='xs'>
            <span>{t('config.section.scheduleEnd.description')}</span>
            <span>{t('config.section.scheduleEnd.description2')}</span>
          </Stack>
        }
      >
        <FormScheduleEnd />
      </FormSection>

      <FormSection
        title={t('config.section.allDay.title')}
        description={t('config.section.allDay.description')}
      >
        <Stack gap='md'>
          <SwitchRow
            label={t('config.section.allDay.enableLabel')}
            checked={enablesAllDay}
            onCheckedChange={setEnablesAllDay}
          />
          <FormAllday />
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.section.note.title')}
        description={
          <Stack gap='xs'>
            <span>{t('config.section.note.description')}</span>
            <span>{t('config.section.note.description2')}</span>
          </Stack>
        }
      >
        <Stack gap='md'>
          <SwitchRow
            label={t('config.section.note.enableLabel')}
            checked={enablesNote}
            onCheckedChange={setEnablesNote}
          />
          <FormNote />
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.section.recurrence.title')}
        description={
          <Stack gap='xs'>
            <span>{t('config.section.recurrence.description')}</span>
            <span>{t('config.section.recurrence.description2')}</span>
          </Stack>
        }
      >
        <Stack gap='md'>
          <SwitchRow
            label={t('config.section.recurrence.enableLabel')}
            checked={enablesRecurrence}
            onCheckedChange={setEnablesRecurrence}
          />
          <FormRecurrence />
        </Stack>
      </FormSection>

      <FormSection
        title={t('config.section.interaction.title')}
        description={
          <Stack gap='xs'>
            <span>{t('config.section.interaction.description')}</span>
            <span>{t('config.section.interaction.description2')}</span>
          </Stack>
        }
      >
        <FormInteraction />
      </FormSection>

      <CollapsibleCard title={t('config.section.advanced')}>
        <Stack gap='lg'>
          <FormSection
            title={t('config.section.initialView.title')}
            description={t('config.section.initialView.description')}
          >
            <FormInitialView />
          </FormSection>

          <FormSection
            title={t('config.section.visibleViews.title')}
            description={
              <Stack gap='xs'>
                <span>{t('config.section.visibleViews.description')}</span>
                <span>{t('config.section.visibleViews.description2')}</span>
              </Stack>
            }
          >
            <FormVisibleViews />
          </FormSection>

          <FormSection
            title={t('config.section.slotMinmax.title')}
            description={
              <Stack gap='xs'>
                <span>{t('config.section.slotMinmax.description')}</span>
                <span>{t('config.section.slotMinmax.description2')}</span>
              </Stack>
            }
          >
            <Stack gap='md'>
              <FormSlotMinmax />
              <FormSlotDuration />
              <SwitchRow
                label={t('config.form.scrollsToNow')}
                checked={scrollsToNow}
                onCheckedChange={setScrollsToNow}
              />
            </Stack>
          </FormSection>

          <FormSection
            title={t('config.section.businessDays.title')}
            description={
              <Stack gap='xs'>
                <span>{t('config.section.businessDays.description')}</span>
                <span>{t('config.section.businessDays.description2')}</span>
              </Stack>
            }
          >
            <DaysOfWeekForm />
          </FormSection>

          <FormSection
            title={t('config.section.firstDay.title')}
            description={
              <Stack gap='xs'>
                <span>{t('config.section.firstDay.description')}</span>
                <span>{t('config.section.firstDay.description2')}</span>
              </Stack>
            }
          >
            <FirstDayForm />
          </FormSection>

          <FormSection
            title={t('config.section.category.title')}
            description={
              <Stack gap='xs'>
                <span>{t('config.section.category.description')}</span>
                <span>{t('config.section.category.description2')}</span>
                <span>{t('config.section.category.description3')}</span>
              </Stack>
            }
          >
            <Stack gap='md'>
              <FormCategory />
              <SwitchRow
                label={t('config.form.showsLegend')}
                checked={showsLegend}
                onCheckedChange={setShowsLegend}
              />
            </Stack>
          </FormSection>

          <FormSection
            title={t('config.section.assignee.title')}
            description={
              <Stack gap='xs'>
                <span>{t('config.section.assignee.description')}</span>
                <span>{t('config.section.assignee.description2')}</span>
              </Stack>
            }
          >
            <FormAssignee />
          </FormSection>

          <FormSection
            title={t('config.section.colors.title')}
            description={
              <Stack gap='xs'>
                <span>{t('config.section.colors.description')}</span>
                <span>{t('config.section.colors.description2')}</span>
              </Stack>
            }
          >
            <FormColors />
          </FormSection>

          <FormSection
            title={t('config.section.backgroundEvent.title')}
            description={
              <Stack gap='xs'>
                <span>{t('config.section.backgroundEvent.description')}</span>
                <span>{t('config.section.backgroundEvent.description2')}</span>
              </Stack>
            }
          >
            <Stack gap='md'>
              <SwitchRow
                label={t('config.section.backgroundEvent.enableLabel')}
                checked={enablesBackgroundEvent}
                onCheckedChange={setEnablesBackgroundEvent}
              />
              <FormBackgroundEvent />
            </Stack>
          </FormSection>

          <FormSection
            title={t('config.section.sort.title')}
            description={
              <Stack gap='xs'>
                <span>{t('config.section.sort.description')}</span>
                <span>{t('config.section.sort.description2')}</span>
              </Stack>
            }
          >
            <FormSort />
          </FormSection>
        </Stack>
      </CollapsibleCard>

      <DeleteButton />
    </Stack>
  );
};

export default Component;
