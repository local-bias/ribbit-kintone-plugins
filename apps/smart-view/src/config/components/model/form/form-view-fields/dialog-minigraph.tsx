import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { FormSection, SelectField, Stack, Switch, Tooltip } from '@repo/design-system';
import { produce } from 'immer';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { Suspense, useCallback } from 'react';
import { smartViewEdition } from '#edition';
import { appFieldsAtom } from '@/config/states/app-fields';
import {
  selectedConditionAtom,
  selectedViewFieldDetailSettingIndexAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const GRAPH_TYPES = [
  { value: 'bar', label: t('config.app.form.view-fields.minigraph.graphType.bar') },
  { value: 'stackedBar', label: t('config.app.form.view-fields.minigraph.graphType.stackedBar') },
  { value: 'pie', label: t('config.app.form.view-fields.minigraph.graphType.pie') },
] as const;

type GraphType = (typeof GRAPH_TYPES)[number]['value'];

function MinigraphForm({ property }: { property: kintoneAPI.property.Subtable }) {
  const selectedIndex = useAtomValue(selectedViewFieldDetailSettingIndexAtom);
  const condition = useAtomValue(selectedConditionAtom);
  const viewField = selectedIndex !== null ? condition.viewFields[selectedIndex] : null;

  const maxMinigraphFields = smartViewEdition.limits.maxMinigraphFields;
  const otherEnabledCount = condition.viewFields.filter(
    (field, i) => i !== selectedIndex && field.isMiniGraphEnabled
  ).length;
  const isMinigraphLimitReached =
    maxMinigraphFields !== null &&
    !viewField?.isMiniGraphEnabled &&
    otherEnabledCount >= maxMinigraphFields;

  const propertyFieldsArray = Object.values(property.fields);
  const valueSelectableFields = propertyFieldsArray.filter(
    (field) => field.type === 'NUMBER' || field.type === 'CALC'
  );
  const index = selectedIndex ?? 0;

  const onMiniGraphEnabledChange = useAtomCallback(
    useCallback((_, set, targetIndex: number, value: boolean) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[targetIndex];
          if (!draftItem) {
            return;
          }
          draftItem.isMiniGraphEnabled = value;
        })
      );
    }, [])
  );

  const onMiniGraphTypeChange = useAtomCallback(
    useCallback((_, set, targetIndex: number, value: string) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[targetIndex];
          if (!draftItem) {
            return;
          }
          draftItem.miniGraphType = value as GraphType;
        })
      );
    }, [])
  );

  const onMiniGraphValueFieldCodeChange = useAtomCallback(
    useCallback((_, set, targetIndex: number, value: string) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[targetIndex];
          if (!draftItem) {
            return;
          }
          draftItem.miniGraphValueFieldCode = value;
        })
      );
    }, [])
  );

  const onMiniGraphLabelFieldCodeChange = useAtomCallback(
    useCallback((_, set, targetIndex: number, value: string) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[targetIndex];
          if (!draftItem) {
            return;
          }
          draftItem.miniGraphLabelFieldCode = value;
        })
      );
    }, [])
  );

  return (
    <FormSection
      title={t('config.app.form.view-fields.minigraph.title')}
      description={t('config.app.form.view-fields.minigraph.description')}
    >
      {isMinigraphLimitReached ? (
        <Tooltip content={t('common.config.freeEdition.singleMinigraphOnly')}>
          <span>
            <Switch
              checked={false}
              onCheckedChange={() => {}}
              disabled
              label={t('config.app.form.view-fields.minigraph.label')}
            />
          </span>
        </Tooltip>
      ) : (
        <Switch
          checked={viewField?.isMiniGraphEnabled ?? false}
          onCheckedChange={(checked) => onMiniGraphEnabledChange(index, checked)}
          label={t('config.app.form.view-fields.minigraph.label')}
        />
      )}
      {viewField?.isMiniGraphEnabled && (
        <Stack gap='sm'>
          <SelectField
            label={t('config.app.form.view-fields.minigraph.graphType.label')}
            value={viewField?.miniGraphType ?? ''}
            options={GRAPH_TYPES}
            width='full'
            onChange={(e) => onMiniGraphTypeChange(index, e.target.value)}
          />
          <SelectField
            label={t('config.app.form.view-fields.minigraph.valueField.label')}
            value={viewField?.miniGraphValueFieldCode ?? ''}
            options={valueSelectableFields.map((field) => ({
              value: field.code,
              label: field.label,
            }))}
            width='full'
            onChange={(e) => onMiniGraphValueFieldCodeChange(index, e.target.value)}
          />
          <SelectField
            label={t('config.app.form.view-fields.minigraph.labelField.label')}
            value={viewField?.miniGraphLabelFieldCode ?? ''}
            options={propertyFieldsArray.map((field) => ({
              value: field.code,
              label: field.label,
            }))}
            width='full'
            onChange={(e) => onMiniGraphLabelFieldCodeChange(index, e.target.value)}
          />
        </Stack>
      )}
    </FormSection>
  );
}

function MinigraphFormContainer() {
  const selectedIndex = useAtomValue(selectedViewFieldDetailSettingIndexAtom);
  const condition = useAtomValue(selectedConditionAtom);
  const viewField = selectedIndex !== null ? condition.viewFields[selectedIndex] : null;
  const properties = useAtomValue(appFieldsAtom);
  const property = properties.find((p) => p.code === viewField?.fieldCode);

  if (property?.type !== 'SUBTABLE') {
    return null;
  }

  return <MinigraphForm property={property} />;
}

export default function ViewFieldDetailDialogMinigraphForm() {
  return (
    <Suspense fallback={null}>
      <MinigraphFormContainer />
    </Suspense>
  );
}
