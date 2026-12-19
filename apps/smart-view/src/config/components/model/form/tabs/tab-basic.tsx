import { FormDescription, FormSection, Inline, Stack, Switch } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import CreateViewButton from '../create-view-button';
import JoinConditionForm from '../form-join-condition';
import ViewDisplayingFieldsForm from '../form-view-fields';
import ViewIdForm from '../form-view-id';
import ViewIdFormError from '../form-view-id-error';
import ImportingViewFields from '../importing-view-fields';

const isViewFieldsControlEnabledAtom = getConditionPropertyAtom('isViewFieldsControlEnabled');

const Component: FC = () => {
  const [isViewFieldsControlEnabled, setIsViewFieldsControlEnabled] = useAtom(
    isViewFieldsControlEnabledAtom
  );

  return (
    <Stack gap='md'>
      <FormSection
        title={t('config.app.form.view-id.title')}
        description={t('config.app.form.view-id.description.1')}
      >
        <Inline gap='md' align='center'>
          <ViewIdForm />
          <CreateViewButton />
        </Inline>
        <ViewIdFormError />
      </FormSection>

      <FormSection
        title={t('config.app.form.view-fields.title')}
        description={
          <>
            {t('config.app.form.view-fields.description.1')}
            <br />
            {t('config.app.form.view-fields.description.2')}
          </>
        }
      >
        <div>
          <ImportingViewFields />
        </div>
        <ViewDisplayingFieldsForm />
        <div className='mt-4 border-t border-hairline pt-4'>
          <Stack gap='xs'>
            <h3 className='m-0 text-md font-semibold text-fg'>
              {t('config.app.form.isViewFieldsControlEnabled.title')}
            </h3>
            <FormDescription>
              {t('config.app.form.isViewFieldsControlEnabled.description')}
            </FormDescription>
            <Switch
              checked={isViewFieldsControlEnabled}
              onCheckedChange={setIsViewFieldsControlEnabled}
              label={t('config.app.form.isViewFieldsControlEnabled.label')}
            />
          </Stack>
        </div>
      </FormSection>

      <FormSection
        title={t('config.app.form.joinConditions.title')}
        description={t('config.app.form.joinConditions.description')}
      >
        <JoinConditionForm />
      </FormSection>
    </Stack>
  );
};

export default Component;
