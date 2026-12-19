import {
  Card,
  FormDescription,
  FormSection,
  IconButton,
  Inline,
  Stack,
  Switch,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { GripVertical, Link2, Plus } from 'lucide-react';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const isRecordCreateReplacedAtom = getConditionPropertyAtom('isRecordCreateReplaced');
const isEditableAtom = getConditionPropertyAtom('isEditable');
const isInlineCellEditingEnabledAtom = getConditionPropertyAtom('isInlineCellEditingEnabled');
const isEditorControlEnabledAtom = getConditionPropertyAtom('isEditorControlEnabled');
const isDeletableAtom = getConditionPropertyAtom('isDeletable');
const isBulkUpdateEnabledAtom = getConditionPropertyAtom('isBulkUpdateEnabled');
const isCsvExportEnabledAtom = getConditionPropertyAtom('isCsvExportEnabled');
const isCsvDownloaderControlEnabledAtom = getConditionPropertyAtom('isCsvDownloaderControlEnabled');

export const JoinConditionFormOss: FC = () => (
  <Tooltip content={t('common.config.plusOnly')} block>
    <div className='w-full'>
      <Card elevation={0} padding='sm'>
        <Inline gap='sm' align='center' wrap={false}>
          <span className='inline-flex shrink-0 p-1.5 text-fg-subtle' aria-hidden='true'>
            <GripVertical className='size-4.5' strokeWidth={1.75} />
          </span>
          <div className='min-w-0 flex-1'>
            <Inline gap='sm' align='center'>
              <TextField label='このアプリのキーフィールド' value='' width='lg' disabled />
              <Link2 className='size-4 shrink-0 text-fg-subtle' aria-hidden='true' />
              <Stack gap='xs'>
                <TextField label='結合するアプリ' value='' width='lg' disabled />
                <TextField label='結合するアプリのキーフィールド' value='' width='lg' disabled />
              </Stack>
            </Inline>
          </div>
          <Tooltip content='結合条件を追加する'>
            <span>
              <IconButton size='sm' aria-label='結合条件を追加する' disabled>
                <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
              </IconButton>
            </span>
          </Tooltip>
        </Inline>
      </Card>
    </div>
  </Tooltip>
);

export const OperationsTabContentOss: FC = () => {
  const [isRecordCreateReplaced, setIsRecordCreateReplaced] = useAtom(isRecordCreateReplacedAtom);
  const isEditable = useAtomValue(isEditableAtom);
  const isInlineCellEditingEnabled = useAtomValue(isInlineCellEditingEnabledAtom);
  const isEditorControlEnabled = useAtomValue(isEditorControlEnabledAtom);
  const isDeletable = useAtomValue(isDeletableAtom);
  const isBulkUpdateEnabled = useAtomValue(isBulkUpdateEnabledAtom);
  const isCsvExportEnabled = useAtomValue(isCsvExportEnabledAtom);
  const isCsvDownloaderControlEnabled = useAtomValue(isCsvDownloaderControlEnabledAtom);

  return (
    <Stack gap='md'>
      <FormSection
        title={t('config.app.form.recordCreate.title')}
        description={t('config.app.form.isRecordCreateReplaced.description')}
      >
        <Switch
          checked={isRecordCreateReplaced}
          onCheckedChange={setIsRecordCreateReplaced}
          label={t('config.app.form.isRecordCreateReplaced.label')}
        />
      </FormSection>

      <FormSection
        title={t('config.app.form.editFeatures.title')}
        description={t('config.app.form.isEditable.description')}
      >
        <Tooltip content={t('common.config.plusOnly')}>
          <span>
            <Switch
              checked={isEditable}
              onCheckedChange={() => {}}
              label={t('config.app.form.isEditable.label')}
              disabled
            />
          </span>
        </Tooltip>

        <div className='mt-2 border-t border-hairline pt-4'>
          <Stack gap='xs'>
            <FormDescription>
              {t('config.app.form.isInlineCellEditingEnabled.description')}
            </FormDescription>
            <Tooltip content={t('common.config.plusOnly')}>
              <span>
                <Switch
                  checked={isInlineCellEditingEnabled}
                  onCheckedChange={() => {}}
                  label={t('config.app.form.isInlineCellEditingEnabled.label')}
                  disabled
                />
              </span>
            </Tooltip>
          </Stack>
        </div>

        <div className='mt-2 border-t border-hairline pt-4'>
          <Stack gap='xs'>
            <h3 className='m-0 text-md font-semibold text-fg'>
              {t('config.app.form.isEditorControlEnabled.title')}
            </h3>
            <FormDescription>
              {t('config.app.form.isEditorControlEnabled.description')}
            </FormDescription>
            <Tooltip content={t('common.config.plusOnly')}>
              <span>
                <Switch
                  checked={isEditorControlEnabled}
                  onCheckedChange={() => {}}
                  label={t('config.app.form.isEditorControlEnabled.label')}
                  disabled
                />
              </span>
            </Tooltip>
          </Stack>
        </div>
      </FormSection>

      <FormSection
        title={t('config.app.form.deleteFeatures.title')}
        description={t('config.app.form.isDeletable.description')}
      >
        <Tooltip content={t('common.config.plusOnly')}>
          <span>
            <Switch
              checked={isDeletable}
              onCheckedChange={() => {}}
              label={t('config.app.form.isDeletable.label')}
              disabled
            />
          </span>
        </Tooltip>
      </FormSection>

      <FormSection
        title={t('config.app.form.bulkUpdate.title')}
        description={t('config.app.form.isBulkUpdateEnabled.description')}
      >
        <Tooltip content={t('common.config.plusOnly')}>
          <span>
            <Switch
              checked={isBulkUpdateEnabled}
              onCheckedChange={() => {}}
              label={t('config.app.form.isBulkUpdateEnabled.label')}
              disabled
            />
          </span>
        </Tooltip>
      </FormSection>

      <FormSection
        title={t('config.app.form.csvExport.title')}
        description={t('config.app.form.csvExport.description')}
      >
        <Tooltip content={t('common.config.plusOnly')}>
          <span>
            <Switch
              checked={isCsvExportEnabled}
              onCheckedChange={() => {}}
              label={t('config.app.form.isCsvExportEnabled.label')}
              disabled
            />
          </span>
        </Tooltip>

        <div className='mt-2 border-t border-hairline pt-4'>
          <Stack gap='xs'>
            <h3 className='m-0 text-md font-semibold text-fg'>
              {t('config.app.form.isCsvDownloaderControlEnabled.title')}
            </h3>
            <FormDescription>
              {t('config.app.form.isCsvDownloaderControlEnabled.description')}
            </FormDescription>
            <Tooltip content={t('common.config.plusOnly')}>
              <span>
                <Switch
                  checked={isCsvDownloaderControlEnabled}
                  onCheckedChange={() => {}}
                  label={t('config.app.form.isCsvDownloaderControlEnabled.label')}
                  disabled
                />
              </span>
            </Tooltip>
          </Stack>
        </div>
      </FormSection>
    </Stack>
  );
};
