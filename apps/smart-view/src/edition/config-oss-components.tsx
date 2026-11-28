import { JotaiSwitch } from '@konomi-app/kintone-utilities-jotai';
import AddIcon from '@mui/icons-material/Add';
import { IconButton, TextField, Tooltip } from '@mui/material';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { GripVertical, Link2Icon } from 'lucide-react';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export const JoinConditionFormOss: FC = () => (
  <div className='space-y-4'>
    <Tooltip title={t('common.config.plusOnly')}>
      <div className={cn('flex items-center gap-4')}>
        <div className='grid place-items-center p-4 outline-none grab' tabIndex={-1}>
          <GripVertical className='w-5 h-5 text-gray-400' />
        </div>
        <div className=''>
          <div className='flex items-center gap-2'>
            <TextField
              label='このアプリのキーフィールド'
              variant='outlined'
              color='primary'
              sx={{ width: '350px' }}
              disabled
            />
            <Link2Icon />
            <div className='space-y-4'>
              <div>
                <TextField
                  label='結合するアプリ'
                  variant='outlined'
                  color='primary'
                  sx={{ width: '350px' }}
                  disabled
                />
              </div>
              <TextField
                label='結合するアプリのキーフィールド'
                variant='outlined'
                color='primary'
                sx={{ width: '350px' }}
                disabled
              />
            </div>
          </div>
        </div>
        <Tooltip title='表示フィールドを追加する'>
          <IconButton size='small' disabled>
            <AddIcon fontSize='small' />
          </IconButton>
        </Tooltip>
      </div>
    </Tooltip>
  </div>
);

export const OperationsTabContentOss: FC = () => (
  <>
    <PluginFormSection>
      <PluginFormTitle>{t('config.app.form.recordCreate.title')}</PluginFormTitle>
      <PluginFormDescription last>
        {t('config.app.form.isRecordCreateReplaced.description')}
      </PluginFormDescription>
      <div>
        <JotaiSwitch
          atom={getConditionPropertyAtom('isRecordCreateReplaced')}
          label={t('config.app.form.isRecordCreateReplaced.label')}
        />
      </div>
    </PluginFormSection>
    <PluginFormSection>
      <PluginFormTitle>{t('config.app.form.editFeatures.title')}</PluginFormTitle>
      <PluginFormDescription last>
        {t('config.app.form.isEditable.description')}
      </PluginFormDescription>
      <div>
        <Tooltip title={t('common.config.plusOnly')}>
          <div>
            <JotaiSwitch
              atom={getConditionPropertyAtom('isEditable')}
              label={t('config.app.form.isEditable.label')}
              disabled
            />
          </div>
        </Tooltip>
      </div>
      <PluginFormSection className='mt-4'>
        <PluginFormDescription>
          {t('config.app.form.isInlineCellEditingEnabled.description')}
        </PluginFormDescription>
        <Tooltip title={t('common.config.plusOnly')}>
          <div>
            <JotaiSwitch
              atom={getConditionPropertyAtom('isInlineCellEditingEnabled')}
              label={t('config.app.form.isInlineCellEditingEnabled.label')}
              disabled
            />
          </div>
        </Tooltip>
      </PluginFormSection>
      <PluginFormSection>
        <h3 className='text-base font-bold'>
          {t('config.app.form.isEditorControlEnabled.title')}
        </h3>
        <PluginFormDescription last>
          {t('config.app.form.isEditorControlEnabled.description')}
        </PluginFormDescription>
        <Tooltip title={t('common.config.plusOnly')}>
          <div>
            <JotaiSwitch
              atom={getConditionPropertyAtom('isEditorControlEnabled')}
              label={t('config.app.form.isEditorControlEnabled.label')}
              disabled
            />
          </div>
        </Tooltip>
      </PluginFormSection>
    </PluginFormSection>
    <PluginFormSection>
      <PluginFormTitle>{t('config.app.form.deleteFeatures.title')}</PluginFormTitle>
      <PluginFormDescription last>
        {t('config.app.form.isDeletable.description')}
      </PluginFormDescription>
      <Tooltip title={t('common.config.plusOnly')}>
        <div>
          <JotaiSwitch
            atom={getConditionPropertyAtom('isDeletable')}
            disabled
            label={t('config.app.form.isDeletable.label')}
          />
        </div>
      </Tooltip>
    </PluginFormSection>
    <PluginFormSection>
      <PluginFormTitle>{t('config.app.form.bulkUpdate.title')}</PluginFormTitle>
      <PluginFormDescription last>
        {t('config.app.form.isBulkUpdateEnabled.description')}
      </PluginFormDescription>
      <Tooltip title={t('common.config.plusOnly')}>
        <div>
          <JotaiSwitch
            atom={getConditionPropertyAtom('isBulkUpdateEnabled')}
            label={t('config.app.form.isBulkUpdateEnabled.label')}
            disabled
          />
        </div>
      </Tooltip>
    </PluginFormSection>
    <PluginFormSection>
      <PluginFormTitle>{t('config.app.form.csvExport.title')}</PluginFormTitle>
      <PluginFormDescription last>
        {t('config.app.form.csvExport.description')}
      </PluginFormDescription>
      <Tooltip title={t('common.config.plusOnly')}>
        <div>
          <JotaiSwitch
            disabled
            atom={getConditionPropertyAtom('isCsvExportEnabled')}
            label={t('config.app.form.isCsvExportEnabled.label')}
          />
        </div>
      </Tooltip>
      <PluginFormSection>
        <h3 className='text-base font-bold'>
          {t('config.app.form.isCsvDownloaderControlEnabled.title')}
        </h3>
        <PluginFormDescription last>
          {t('config.app.form.isCsvDownloaderControlEnabled.description')}
        </PluginFormDescription>
        <Tooltip title={t('common.config.plusOnly')}>
          <div>
            <JotaiSwitch
              disabled
              atom={getConditionPropertyAtom('isCsvDownloaderControlEnabled')}
              label={t('config.app.form.isCsvDownloaderControlEnabled.label')}
            />
          </div>
        </Tooltip>
      </PluginFormSection>
    </PluginFormSection>
  </>
);
