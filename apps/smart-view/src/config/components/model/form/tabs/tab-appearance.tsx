import { JotaiSwitch } from '@konomi-app/kintone-utilities-jotai';
import { Tooltip } from '@mui/material';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import type { FC } from 'react';
import { smartViewEdition } from '#edition';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import FormatRulesForm from '../form-format-rules';
import FrozenFieldCountForm from '../form-frozen-field-count';
import PaginationChunkForm from '../form-pagination-chunk';
import TableDensityForm from '../form-table-density';
import ViewTypeForm from '../form-view-type';

const Component: FC = () => {
  return (
    <>
      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.frozenFieldCount.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.app.form.frozenFieldCount.description')}
        </PluginFormDescription>
        <FrozenFieldCountForm />
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.view-type.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.app.form.view-type.description.1')}
        </PluginFormDescription>
        <div className='mb-4'>
          <ViewTypeForm />
        </div>
        <PluginFormDescription last>
          {t('config.app.form.isViewTypeControlEnabled.description')}
        </PluginFormDescription>
        <JotaiSwitch
          atom={getConditionPropertyAtom('isViewTypeControlEnabled')}
          label={t('config.app.form.isViewTypeControlEnabled.label')}
        />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.table-density.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.app.form.table-density.description.1')}
        </PluginFormDescription>
        <div className='mb-4'>
          <TableDensityForm />
        </div>
        <PluginFormDescription last>
          {t('config.app.form.isTableDensityControlShown.description')}
        </PluginFormDescription>
        <JotaiSwitch
          atom={getConditionPropertyAtom('isTableDensityControlShown')}
          label={t('config.app.form.isTableDensityControlShown.label')}
        />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.pagination.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.app.form.pagination.description.1')}
        </PluginFormDescription>
        <div className='mb-4'>
          <PaginationChunkForm />
        </div>
        <PluginFormDescription last>
          {t('config.app.form.isPaginationChunkControlShown.description')}
        </PluginFormDescription>
        {smartViewEdition.features.paginationChunkEditable ? (
          <JotaiSwitch
            atom={getConditionPropertyAtom('isPaginationChunkControlShown')}
            label={t('config.app.form.isPaginationChunkControlShown.label')}
          />
        ) : (
          <Tooltip title={t('common.config.plusOnly')}>
            <div>
              <JotaiSwitch
                atom={getConditionPropertyAtom('isPaginationChunkControlShown')}
                label={t('config.app.form.isPaginationChunkControlShown.label')}
                disabled
              />
            </div>
          </Tooltip>
        )}
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.formatRules.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.app.form.formatRules.description')}
        </PluginFormDescription>
        <FormatRulesForm />
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.sortCriteria.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.app.form.isViewSortConditionEnabled.description')}
        </PluginFormDescription>
        <JotaiSwitch
          atom={getConditionPropertyAtom('isViewSortConditionEnabled')}
          label={t('config.app.form.isViewSortConditionEnabled.label')}
        />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.isSortable.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.app.form.isSortable.description')}
        </PluginFormDescription>
        {smartViewEdition.features.sortable ? (
          <JotaiSwitch
            atom={getConditionPropertyAtom('isSortable')}
            label={t('config.app.form.isSortable.label')}
          />
        ) : (
          <Tooltip title={t('common.config.plusOnly')}>
            <div>
              <JotaiSwitch
                disabled
                atom={getConditionPropertyAtom('isSortable')}
                label={t('config.app.form.isSortable.label')}
              />
            </div>
          </Tooltip>
        )}
      </PluginFormSection>
    </>
  );
};

export default Component;
