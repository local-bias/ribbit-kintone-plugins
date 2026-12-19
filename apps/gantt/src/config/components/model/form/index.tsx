import {
  Button,
  Card,
  Checkbox,
  ColorField,
  FieldCombobox,
  FormSection,
  IconButton,
  Inline,
  SelectField,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  ViewCombobox,
} from '@repo/design-system';
import { produce } from 'immer';
import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Plus, Trash2, X } from 'lucide-react';
import { type FC, Suspense, useCallback } from 'react';
import { ganttEdition } from '#edition';
import {
  categorySortFieldsAtom,
  customViewsAtom,
  dateFieldsAtom,
  dependencyFieldsAtom,
  groupableFieldsAtom,
  numberFieldsAtom,
  titleFieldsAtom,
  tooltipSelectableFieldsAtom,
  userFieldsAtom,
} from '@/config/states/kintone';
import {
  getConditionPropertyAtom,
  pluginConditionsAtom,
  selectedConditionIdAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { CategorySetting, GanttScale, RecordCreateMode } from '@/schema/plugin-config';
import DeleteButton from './condition-delete-button';

const viewIdAtom = getConditionPropertyAtom('viewId');
const titleFieldCodeAtom = getConditionPropertyAtom('titleFieldCode');
const startDateFieldCodeAtom = getConditionPropertyAtom('startDateFieldCode');
const endDateFieldCodeAtom = getConditionPropertyAtom('endDateFieldCode');
const assigneeFieldCodeAtom = getConditionPropertyAtom('assigneeFieldCode');
const categoriesAtom = getConditionPropertyAtom('categories');
const progressFieldCodeAtom = getConditionPropertyAtom('progressFieldCode');
const categorySortFieldCodeAtom = getConditionPropertyAtom('categorySortFieldCode');
const defaultScaleAtom = getConditionPropertyAtom('defaultScale');
const tooltipFieldCodesAtom = getConditionPropertyAtom('tooltipFieldCodes');
const dependencyFieldCodeAtom = getConditionPropertyAtom('dependencyFieldCode');
const recordCreateModeAtom = getConditionPropertyAtom('recordCreateMode');

const isRecordCreateMode = (value: string): value is RecordCreateMode =>
  value === 'standard' || value === 'simple';

const isGanttScale = (value: string): value is GanttScale =>
  value === 'day' || value === 'week' || value === 'month';

const handleTitleFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(titleFieldCodeAtom, value);
});
const handleStartDateFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(startDateFieldCodeAtom, value);
});
const handleEndDateFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(endDateFieldCodeAtom, value);
});
const handleAssigneeFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(assigneeFieldCodeAtom, value);
});
const handleProgressFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(progressFieldCodeAtom, value);
});
const handleCategorySortFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(categorySortFieldCodeAtom, value);
});
const handleDependencyFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(dependencyFieldCodeAtom, value);
});

const ViewIdSelect: FC = () => {
  const views = useAtomValue(customViewsAtom);
  const [viewId, setViewId] = useAtom(viewIdAtom);

  return (
    <ViewCombobox
      views={views}
      filterTypes={['CUSTOM']}
      value={viewId}
      onChange={(nextViewId) => setViewId(nextViewId)}
      label={t('config.condition.viewId.label')}
      width='lg'
    />
  );
};

const TitleFieldSelect: FC = () => {
  const fields = useAtomValue(titleFieldsAtom);
  const fieldCode = useAtomValue(titleFieldCodeAtom);
  const onChange = useSetAtom(handleTitleFieldCodeChangeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(nextCode) => onChange(nextCode)}
      label={t('config.condition.titleFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      width='lg'
    />
  );
};

const StartDateFieldSelect: FC = () => {
  const fields = useAtomValue(dateFieldsAtom);
  const fieldCode = useAtomValue(startDateFieldCodeAtom);
  const onChange = useSetAtom(handleStartDateFieldCodeChangeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(nextCode) => onChange(nextCode)}
      label={t('config.condition.startDateFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      width='lg'
    />
  );
};

const EndDateFieldSelect: FC = () => {
  const fields = useAtomValue(dateFieldsAtom);
  const fieldCode = useAtomValue(endDateFieldCodeAtom);
  const onChange = useSetAtom(handleEndDateFieldCodeChangeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(nextCode) => onChange(nextCode)}
      label={t('config.condition.endDateFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      width='lg'
    />
  );
};

const AssigneeFieldSelect: FC = () => {
  const fields = useAtomValue(userFieldsAtom);
  const fieldCode = useAtomValue(assigneeFieldCodeAtom);
  const onChange = useSetAtom(handleAssigneeFieldCodeChangeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(nextCode) => onChange(nextCode)}
      label={t('config.condition.assigneeFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      width='lg'
    />
  );
};

// ─── カテゴリ階層エディタ ────────────────────────────

const CategoryFieldSelect: FC<{
  value: string;
  onChange: (value: string) => void;
}> = ({ value, onChange }) => {
  const fields = useAtomValue(groupableFieldsAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={value}
      onChange={(nextCode) => onChange(nextCode)}
      label={t('config.categories.fieldCode')}
      placeholder={t('config.categories.fieldPlaceholder')}
      width='full'
    />
  );
};

/** 単一カテゴリエントリの編集コンポーネント */
const CategoryEntry: FC<{
  index: number;
  category: CategorySetting;
  onUpdate: (index: number, category: CategorySetting) => void;
  onRemove: (index: number) => void;
}> = ({ index, category, onUpdate, onRemove }) => {
  const handleFieldCodeChange = useCallback(
    (value: string) => {
      onUpdate(index, { ...category, fieldCode: value });
    },
    [index, category, onUpdate]
  );

  const handleToggleColor = useCallback(
    (checked: boolean) => {
      if (!checked) {
        onUpdate(index, { ...category, colors: [] });
      } else {
        onUpdate(index, { ...category, colors: [{ value: '', color: '#4285F4' }] });
      }
    },
    [index, category, onUpdate]
  );

  const handleAddColor = useCallback(() => {
    onUpdate(index, {
      ...category,
      colors: [...category.colors, { value: '', color: '#4285F4' }],
    });
  }, [index, category, onUpdate]);

  const handleUpdateColorValue = useCallback(
    (colorIndex: number, value: string) => {
      const newColors = [...category.colors];
      const current = newColors[colorIndex];
      if (!current) return;
      newColors[colorIndex] = { ...current, value };
      onUpdate(index, { ...category, colors: newColors });
    },
    [index, category, onUpdate]
  );

  const handleUpdateColor = useCallback(
    (colorIndex: number, color: string) => {
      const newColors = [...category.colors];
      const current = newColors[colorIndex];
      if (!current) return;
      newColors[colorIndex] = { ...current, color };
      onUpdate(index, { ...category, colors: newColors });
    },
    [index, category, onUpdate]
  );

  const handleRemoveColor = useCallback(
    (colorIndex: number) => {
      const newColors = category.colors.filter((_, i) => i !== colorIndex);
      onUpdate(index, { ...category, colors: newColors });
    },
    [index, category, onUpdate]
  );

  const hasColors = category.colors.length > 0;

  return (
    <Card padding='sm' subtle>
      <Stack gap='sm'>
        <Inline justify='between' align='center'>
          <span className='text-sm font-semibold text-fg-body'>
            {t('config.categories.level', String(index + 1))}
          </span>
          <Tooltip content={t('config.categories.removeCategory')} placement='top'>
            <IconButton
              size='sm'
              tone='destructive'
              aria-label={t('config.categories.removeCategory')}
              onClick={() => onRemove(index)}
            >
              <X className='size-4' aria-hidden='true' />
            </IconButton>
          </Tooltip>
        </Inline>
        <Suspense fallback={<Skeleton width='full' height='input' />}>
          <CategoryFieldSelect value={category.fieldCode} onChange={handleFieldCodeChange} />
        </Suspense>
        <Checkbox
          checked={hasColors}
          onCheckedChange={handleToggleColor}
          label={t('config.categories.enableColor')}
        />
        {hasColors && (
          <Card padding='sm'>
            <Stack gap='sm'>
              <div className='text-xs font-semibold text-fg-muted'>
                {t('config.categories.colorSettings')}
              </div>
              {category.colors.map((colorEntry, colorIndex) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: 既存スキーマに要素IDがなく順序配列で管理している
                <div key={colorIndex} className='flex flex-wrap items-start gap-2 sm:flex-nowrap'>
                  <div className='min-w-0 flex-1'>
                    <TextField
                      size='sm'
                      label={t('config.categories.colorValue')}
                      value={colorEntry.value}
                      onChange={(e) => handleUpdateColorValue(colorIndex, e.target.value)}
                    />
                  </div>
                  <div className='w-40 shrink-0'>
                    <ColorField
                      size='sm'
                      label={t('config.categories.colorPicker')}
                      value={colorEntry.color}
                      onValueChange={(nextColor) => handleUpdateColor(colorIndex, nextColor)}
                      pickerLabel={t('config.categories.colorPicker')}
                    />
                  </div>
                  <Tooltip content={t('config.categories.removeColor')} placement='top'>
                    <IconButton
                      size='sm'
                      tone='destructive'
                      aria-label={t('config.categories.removeColor')}
                      onClick={() => handleRemoveColor(colorIndex)}
                    >
                      <X className='size-4' aria-hidden='true' />
                    </IconButton>
                  </Tooltip>
                </div>
              ))}
              <div>
                <Button
                  variant='outline'
                  size='sm'
                  startIcon={<Plus className='size-4' aria-hidden='true' />}
                  onClick={handleAddColor}
                >
                  {t('config.categories.addColor')}
                </Button>
              </div>
            </Stack>
          </Card>
        )}
      </Stack>
    </Card>
  );
};

/** カテゴリ階層リストエディタ */
const CategoriesEditor: FC = () => {
  const [categories, setCategories] = useAtom(categoriesAtom);

  const handleUpdate = useCallback(
    (index: number, category: CategorySetting) => {
      setCategories(
        produce((draft: CategorySetting[]) => {
          draft[index] = category;
        })
      );
    },
    [setCategories]
  );

  const handleRemove = useCallback(
    (index: number) => {
      setCategories(
        produce((draft: CategorySetting[]) => {
          draft.splice(index, 1);
        })
      );
    },
    [setCategories]
  );

  const addDisabled =
    ganttEdition.limits.maxCategories !== null &&
    (categories as CategorySetting[]).length >= ganttEdition.limits.maxCategories;

  const handleAdd = useCallback(() => {
    if (addDisabled) {
      return;
    }
    setCategories(
      produce((draft: CategorySetting[]) => {
        draft.push({ fieldCode: '', colors: [] });
      })
    );
  }, [setCategories, addDisabled]);

  return (
    <Stack gap='sm'>
      {(categories as CategorySetting[]).map((category, index) => (
        <CategoryEntry
          // biome-ignore lint/suspicious/noArrayIndexKey: 既存スキーマに要素IDがなく階層順で管理している
          key={index}
          index={index}
          category={category}
          onUpdate={handleUpdate}
          onRemove={handleRemove}
        />
      ))}
      <Tooltip
        content={addDisabled ? t('config.categories.plusOnly') : ''}
        placement='top'
        block
        disabled={!addDisabled}
      >
        <span className='block w-full'>
          <Button
            variant='outline'
            fullWidth
            startIcon={<Plus className='size-4' aria-hidden='true' />}
            onClick={handleAdd}
            disabled={addDisabled}
          >
            {t('config.categories.addCategory')}
          </Button>
        </span>
      </Tooltip>
    </Stack>
  );
};

const ProgressFieldSelect: FC = () => {
  const fields = useAtomValue(numberFieldsAtom);
  const fieldCode = useAtomValue(progressFieldCodeAtom);
  const onChange = useSetAtom(handleProgressFieldCodeChangeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(nextCode) => onChange(nextCode)}
      label={t('config.condition.progressFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      width='lg'
    />
  );
};

const CategorySortFieldSelect: FC = () => {
  const fields = useAtomValue(categorySortFieldsAtom);
  const fieldCode = useAtomValue(categorySortFieldCodeAtom);
  const onChange = useSetAtom(handleCategorySortFieldCodeChangeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(nextCode) => onChange(nextCode)}
      label={t('config.condition.categorySortFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      width='lg'
    />
  );
};

const DependencyFieldSelect: FC = () => {
  const fields = useAtomValue(dependencyFieldsAtom);
  const fieldCode = useAtomValue(dependencyFieldCodeAtom);
  const onChange = useSetAtom(handleDependencyFieldCodeChangeAtom);
  const disabled = !ganttEdition.features.dependencies;
  const select = (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(nextCode) => {
        if (!disabled) {
          onChange(nextCode);
        }
      }}
      label={t('config.condition.dependencyFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
      width='lg'
      disabled={disabled}
    />
  );
  if (!disabled) {
    return select;
  }
  return (
    <Tooltip content={t('config.condition.dependencyFieldCode.plusOnly')} placement='top'>
      <span className='inline-flex max-w-full'>{select}</span>
    </Tooltip>
  );
};

const DefaultScaleSelect: FC = () => {
  const [defaultScale, setDefaultScale] = useAtom(defaultScaleAtom);

  return (
    <SelectField
      label={t('config.condition.defaultScale.label')}
      value={defaultScale}
      width='md'
      onChange={(e) => {
        const value = e.target.value;
        if (isGanttScale(value)) {
          setDefaultScale(value);
        }
      }}
      options={[
        { value: 'day', label: t('desktop.scale.day') },
        { value: 'week', label: t('desktop.scale.week') },
        { value: 'month', label: t('desktop.scale.month') },
      ]}
    />
  );
};

const RecordCreateModeSelect: FC = () => {
  const selectedConditionId = useAtomValue(selectedConditionIdAtom);
  const recordCreateMode = useAtomValue(recordCreateModeAtom);
  const setConditions = useSetAtom(pluginConditionsAtom);
  const safeRecordCreateMode = isRecordCreateMode(recordCreateMode) ? recordCreateMode : 'standard';

  return (
    <SelectField
      label={t('config.condition.recordCreateMode.label')}
      value={safeRecordCreateMode}
      width='md'
      onChange={(event) => {
        const value = event.target.value;
        if (!selectedConditionId || !isRecordCreateMode(value)) {
          return;
        }
        setConditions((currentConditions) =>
          currentConditions.map((currentCondition) =>
            currentCondition.id === selectedConditionId
              ? { ...currentCondition, recordCreateMode: value }
              : currentCondition
          )
        );
      }}
      options={[
        { value: 'standard', label: t('config.recordCreateMode.standard') },
        { value: 'simple', label: t('config.recordCreateMode.simple') },
      ]}
    />
  );
};

// ─── ツールチップ追加表示フィールドエディタ ──────────

const TooltipFieldSelect: FC<{
  index: number;
  fieldCode: string;
  onChange: (value: string) => void;
}> = ({ index, fieldCode, onChange }) => {
  const fields = useAtomValue(tooltipSelectableFieldsAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(nextCode) => onChange(nextCode)}
      label={`${t('config.condition.tooltipFieldCodes.label')} ${index + 1}`}
      placeholder={t('config.condition.fieldPlaceholder')}
      width='full'
    />
  );
};

interface TooltipFieldSelectRowProps {
  index: number;
  fieldCode: string;
  onUpdate: (index: number, value: string) => void;
  onRemove: (index: number) => void;
}

const TooltipFieldSelectRow: FC<TooltipFieldSelectRowProps> = ({
  index,
  fieldCode,
  onUpdate,
  onRemove,
}) => {
  const onChange = useCallback((value: string) => onUpdate(index, value), [index, onUpdate]);
  const handleRemove = useCallback(() => onRemove(index), [index, onRemove]);

  return (
    <div className='flex items-center gap-2'>
      <div className='min-w-0 flex-1 max-w-90'>
        <Suspense fallback={<Skeleton width='lg' height='input' />}>
          <TooltipFieldSelect index={index} fieldCode={fieldCode} onChange={onChange} />
        </Suspense>
      </div>
      <Tooltip content={t('config.condition.tooltipFieldCodes.remove')} placement='top'>
        <IconButton
          size='sm'
          tone='destructive'
          onClick={handleRemove}
          aria-label={t('config.condition.tooltipFieldCodes.remove')}
        >
          <Trash2 className='size-4' aria-hidden='true' />
        </IconButton>
      </Tooltip>
    </div>
  );
};

const TooltipFieldsEditor: FC = () => {
  const [tooltipFieldCodes, setTooltipFieldCodes] = useAtom(tooltipFieldCodesAtom);

  const handleUpdate = useCallback(
    (index: number, value: string) => {
      setTooltipFieldCodes(
        produce(tooltipFieldCodes as string[], (draft) => {
          draft[index] = value;
        })
      );
    },
    [tooltipFieldCodes, setTooltipFieldCodes]
  );

  const handleRemove = useCallback(
    (index: number) => {
      setTooltipFieldCodes(
        produce(tooltipFieldCodes as string[], (draft) => {
          draft.splice(index, 1);
        })
      );
    },
    [tooltipFieldCodes, setTooltipFieldCodes]
  );

  const addDisabled =
    ganttEdition.limits.maxTooltipFields !== null &&
    (tooltipFieldCodes as string[]).length >= ganttEdition.limits.maxTooltipFields;

  const handleAdd = useCallback(() => {
    if (addDisabled) {
      return;
    }
    setTooltipFieldCodes(
      produce(tooltipFieldCodes as string[], (draft) => {
        draft.push('');
      })
    );
  }, [tooltipFieldCodes, setTooltipFieldCodes, addDisabled]);

  return (
    <Stack gap='sm'>
      {(tooltipFieldCodes as string[]).map((fieldCode, index) => (
        <TooltipFieldSelectRow
          // biome-ignore lint/suspicious/noArrayIndexKey: 既存スキーマは文字列配列で管理している
          key={index}
          index={index}
          fieldCode={fieldCode}
          onUpdate={handleUpdate}
          onRemove={handleRemove}
        />
      ))}
      <div>
        <Tooltip
          content={addDisabled ? t('config.condition.tooltipFieldCodes.plusOnly') : ''}
          placement='top'
          disabled={!addDisabled}
        >
          <span className='inline-flex'>
            <Button
              variant='outline'
              size='sm'
              startIcon={<Plus className='size-4' aria-hidden='true' />}
              onClick={handleAdd}
              disabled={addDisabled}
            >
              {t('config.condition.tooltipFieldCodes.add')}
            </Button>
          </span>
        </Tooltip>
      </div>
    </Stack>
  );
};

const FieldSelectFallback: FC = () => <Skeleton width='lg' height='input' />;

const FormContent: FC = () => {
  const selectedConditionId = useAtomValue(selectedConditionIdAtom);

  return (
    <Stack key={selectedConditionId ?? 'unselected'} gap='lg'>
      <FormSection
        title={t('config.form.section.basic')}
        description={t('config.form.description.viewId')}
      >
        <Suspense fallback={<FieldSelectFallback />}>
          <ViewIdSelect />
        </Suspense>
      </FormSection>
      <FormSection
        title={t('config.form.section.fields')}
        description={t('config.form.description.fields')}
      >
        <Stack gap='md'>
          <Suspense fallback={<FieldSelectFallback />}>
            <TitleFieldSelect />
          </Suspense>
          <Suspense fallback={<FieldSelectFallback />}>
            <StartDateFieldSelect />
          </Suspense>
          <Suspense fallback={<FieldSelectFallback />}>
            <EndDateFieldSelect />
          </Suspense>
        </Stack>
      </FormSection>
      <FormSection
        title={t('config.form.section.categories')}
        description={t('config.form.description.categories')}
      >
        <CategoriesEditor />
      </FormSection>
      <FormSection
        title={t('config.form.section.optional')}
        description={t('config.form.description.optional')}
      >
        <Stack gap='md'>
          <Suspense fallback={<FieldSelectFallback />}>
            <AssigneeFieldSelect />
          </Suspense>
          <Suspense fallback={<FieldSelectFallback />}>
            <ProgressFieldSelect />
          </Suspense>
          <Suspense fallback={<FieldSelectFallback />}>
            <CategorySortFieldSelect />
          </Suspense>
        </Stack>
      </FormSection>
      <FormSection
        title={t('config.form.section.dependencies')}
        description={t('config.form.description.dependencyFieldCode')}
      >
        <Suspense fallback={<FieldSelectFallback />}>
          <DependencyFieldSelect />
        </Suspense>
      </FormSection>
      <FormSection
        title={t('config.form.section.display')}
        description={t('config.form.description.defaultScale')}
      >
        <DefaultScaleSelect />
      </FormSection>
      <FormSection
        title={t('config.form.section.recordCreateMode')}
        description={t('config.form.description.recordCreateMode')}
      >
        <RecordCreateModeSelect />
      </FormSection>
      <FormSection
        title={t('config.form.section.tooltipFields')}
        description={t('config.form.description.tooltipFields')}
      >
        <TooltipFieldsEditor />
      </FormSection>
      <DeleteButton />
    </Stack>
  );
};

const FormContainer: FC = () => {
  return <FormContent />;
};

export default FormContainer;
