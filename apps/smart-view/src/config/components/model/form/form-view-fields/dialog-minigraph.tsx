import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { FormControlLabel, MenuItem, Switch, TextField, Tooltip } from '@mui/material';
import { useAtomValue } from '@repo/jotai';
import { useAtomCallback } from '@repo/jotai/utils';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { produce } from 'immer';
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

  // React 19 optimized: Cache property fields array
  const propertyFieldsArray = Object.values(property.fields);
  // React 19 optimized: Cache filtered fields to avoid recalculation
  const valueSelectableFields = propertyFieldsArray.filter(
    (field) => field.type === 'NUMBER' || field.type === 'CALC'
  );
  const index = selectedIndex ?? 0;

  // React 19 optimized: Simplified callbacks without unnecessary dependencies
  const onMiniGraphEnabledChange = useAtomCallback(
    useCallback((_, set, index: number, value: boolean) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[index];
          if (!draftItem) {
            return;
          }
          draftItem.isMiniGraphEnabled = value;
        })
      );
    }, [])
  );

  const onMiniGraphTypeChange = useAtomCallback(
    useCallback((_, set, index: number, value: string) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[index];
          if (!draftItem) {
            return;
          }
          draftItem.miniGraphType = value as GraphType;
        })
      );
    }, [])
  );

  const onMiniGraphValueFieldCodeChange = useAtomCallback(
    useCallback((_, set, index: number, value: string) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[index];
          if (!draftItem) {
            return;
          }
          draftItem.miniGraphValueFieldCode = value;
        })
      );
    }, [])
  );

  const onMiniGraphLabelFieldCodeChange = useAtomCallback(
    useCallback((_, set, index: number, value: string) => {
      set(selectedConditionAtom, (prev) =>
        produce(prev, (draft) => {
          const draftItem = draft.viewFields[index];
          if (!draftItem) {
            return;
          }
          draftItem.miniGraphLabelFieldCode = value;
        })
      );
    }, [])
  );

  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.app.form.view-fields.minigraph.title')}</PluginFormTitle>
      <PluginFormDescription last>
        {t('config.app.form.view-fields.minigraph.description')}
      </PluginFormDescription>
      {isMinigraphLimitReached ? (
        <Tooltip title={t('common.config.freeEdition.singleMinigraphOnly')}>
          <div>
            <FormControlLabel
              control={<Switch checked={false} disabled />}
              label={t('config.app.form.view-fields.minigraph.label')}
            />
          </div>
        </Tooltip>
      ) : (
        <FormControlLabel
          control={
            <Switch
              checked={viewField?.isMiniGraphEnabled ?? false}
              onChange={(_, checked) => onMiniGraphEnabledChange(index, checked)}
            />
          }
          label={t('config.app.form.view-fields.minigraph.label')}
        />
      )}
      {viewField?.isMiniGraphEnabled && (
        <div className='grid gap-4'>
          <TextField
            select
            label={t('config.app.form.view-fields.minigraph.graphType.label')}
            value={viewField?.miniGraphType ?? ''}
            fullWidth
            onChange={(e) => onMiniGraphTypeChange(index, e.target.value)}
          >
            {GRAPH_TYPES.map((type) => (
              <MenuItem key={type.value} value={type.value}>
                {type.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label={t('config.app.form.view-fields.minigraph.valueField.label')}
            fullWidth
            value={viewField?.miniGraphValueFieldCode ?? ''}
            onChange={(e) => onMiniGraphValueFieldCodeChange(index, e.target.value)}
          >
            {valueSelectableFields.map((field) => (
              <MenuItem key={field.code} value={field.code}>
                {field.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label={t('config.app.form.view-fields.minigraph.labelField.label')}
            fullWidth
            value={viewField?.miniGraphLabelFieldCode ?? ''}
            onChange={(e) => onMiniGraphLabelFieldCodeChange(index, e.target.value)}
          >
            {propertyFieldsArray.map((field) => (
              <MenuItem key={field.code} value={field.code}>
                {field.label}
              </MenuItem>
            ))}
          </TextField>
        </div>
      )}
    </PluginFormSection>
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
