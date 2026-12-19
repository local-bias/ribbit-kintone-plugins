import { FormDescription, FormSection, Stack, Switch, Tooltip } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { smartViewEdition } from '#edition';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import FormatRulesForm from '../form-format-rules';
import FrozenFieldCountForm from '../form-frozen-field-count';
import PaginationChunkForm from '../form-pagination-chunk';
import TableDensityForm from '../form-table-density';
import ViewTypeForm from '../form-view-type';

const isViewTypeControlEnabledAtom = getConditionPropertyAtom('isViewTypeControlEnabled');
const isTableDensityControlShownAtom = getConditionPropertyAtom('isTableDensityControlShown');
const isPaginationChunkControlShownAtom = getConditionPropertyAtom('isPaginationChunkControlShown');
const isViewSortConditionEnabledAtom = getConditionPropertyAtom('isViewSortConditionEnabled');
const isSortableAtom = getConditionPropertyAtom('isSortable');

const Component: FC = () => {
  const [isViewTypeControlEnabled, setIsViewTypeControlEnabled] = useAtom(
    isViewTypeControlEnabledAtom
  );
  const [isTableDensityControlShown, setIsTableDensityControlShown] = useAtom(
    isTableDensityControlShownAtom
  );
  const [isPaginationChunkControlShown, setIsPaginationChunkControlShown] = useAtom(
    isPaginationChunkControlShownAtom
  );
  const [isViewSortConditionEnabled, setIsViewSortConditionEnabled] = useAtom(
    isViewSortConditionEnabledAtom
  );
  const [isSortable, setIsSortable] = useAtom(isSortableAtom);

  return (
    <Stack gap='md'>
      <FormSection
        title={t('config.app.form.frozenFieldCount.title')}
        description={t('config.app.form.frozenFieldCount.description')}
      >
        <FrozenFieldCountForm />
      </FormSection>

      <FormSection
        title={t('config.app.form.view-type.title')}
        description={t('config.app.form.view-type.description.1')}
      >
        <ViewTypeForm />
        <FormDescription>
          {t('config.app.form.isViewTypeControlEnabled.description')}
        </FormDescription>
        <Switch
          checked={isViewTypeControlEnabled}
          onCheckedChange={setIsViewTypeControlEnabled}
          label={t('config.app.form.isViewTypeControlEnabled.label')}
        />
      </FormSection>

      <FormSection
        title={t('config.app.form.table-density.title')}
        description={t('config.app.form.table-density.description.1')}
      >
        <TableDensityForm />
        <FormDescription>
          {t('config.app.form.isTableDensityControlShown.description')}
        </FormDescription>
        <Switch
          checked={isTableDensityControlShown}
          onCheckedChange={setIsTableDensityControlShown}
          label={t('config.app.form.isTableDensityControlShown.label')}
        />
      </FormSection>

      <FormSection
        title={t('config.app.form.pagination.title')}
        description={t('config.app.form.pagination.description.1')}
      >
        <PaginationChunkForm />
        <FormDescription>
          {t('config.app.form.isPaginationChunkControlShown.description')}
        </FormDescription>
        {smartViewEdition.features.paginationChunkEditable ? (
          <Switch
            checked={isPaginationChunkControlShown}
            onCheckedChange={setIsPaginationChunkControlShown}
            label={t('config.app.form.isPaginationChunkControlShown.label')}
          />
        ) : (
          <Tooltip content={t('common.config.plusOnly')}>
            <span>
              <Switch
                checked={isPaginationChunkControlShown}
                onCheckedChange={() => {}}
                disabled
                label={t('config.app.form.isPaginationChunkControlShown.label')}
              />
            </span>
          </Tooltip>
        )}
      </FormSection>

      <FormSection
        title={t('config.app.form.formatRules.title')}
        description={t('config.app.form.formatRules.description')}
      >
        <FormatRulesForm />
      </FormSection>

      <FormSection
        title={t('config.app.form.sortCriteria.title')}
        description={t('config.app.form.isViewSortConditionEnabled.description')}
      >
        <Switch
          checked={isViewSortConditionEnabled}
          onCheckedChange={setIsViewSortConditionEnabled}
          label={t('config.app.form.isViewSortConditionEnabled.label')}
        />
      </FormSection>

      <FormSection
        title={t('config.app.form.isSortable.title')}
        description={t('config.app.form.isSortable.description')}
      >
        {smartViewEdition.features.sortable ? (
          <Switch
            checked={isSortable}
            onCheckedChange={setIsSortable}
            label={t('config.app.form.isSortable.label')}
          />
        ) : (
          <Tooltip content={t('common.config.plusOnly')}>
            <span>
              <Switch
                checked={isSortable}
                onCheckedChange={() => {}}
                disabled
                label={t('config.app.form.isSortable.label')}
              />
            </span>
          </Tooltip>
        )}
      </FormSection>
    </Stack>
  );
};

export default Component;
