import { JotaiSwitch } from '@konomi-app/kintone-utilities-jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import CreateViewButton from '../create-view-button';
import JoinConditionForm from '../form-join-condition';
import ViewDisplayingFieldsForm from '../form-view-fields';
import ViewIdForm from '../form-view-id';
import ViewIdFormError from '../form-view-id-error';
import ImportingViewFields from '../importing-view-fields';

const Component: FC = () => {
  return (
    <>
      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.view-id.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.app.form.view-id.description.1')}
        </PluginFormDescription>
        <div className='flex items-center gap-8'>
          <ViewIdForm />
          <CreateViewButton />
        </div>
        <ViewIdFormError />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.view-fields.title')}</PluginFormTitle>
        <PluginFormDescription>
          {t('config.app.form.view-fields.description.1')}
        </PluginFormDescription>
        <PluginFormDescription last>
          {t('config.app.form.view-fields.description.2')}
        </PluginFormDescription>
        <div className='flex mt-4 mb-6 gap-4'>
          <ImportingViewFields />
        </div>
        <ViewDisplayingFieldsForm />

        <div className='mt-8'>
          <h3 className='text-base font-bold!'>
            {t('config.app.form.isViewFieldsControlEnabled.title')}
          </h3>
          <PluginFormDescription last className='pt-4'>
            {t('config.app.form.isViewFieldsControlEnabled.description')}
          </PluginFormDescription>
          <JotaiSwitch
            atom={getConditionPropertyAtom('isViewFieldsControlEnabled')}
            label={t('config.app.form.isViewFieldsControlEnabled.label')}
          />
        </div>
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.joinConditions.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.app.form.joinConditions.description')}
        </PluginFormDescription>
        <JoinConditionForm />
      </PluginFormSection>
    </>
  );
};

export default Component;
