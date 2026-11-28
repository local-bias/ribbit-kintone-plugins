import styled from '@emotion/styled';
import { JotaiFieldSelect } from '@konomi-app/kintone-utilities-jotai';
import { MenuItem, Skeleton, TextField, Tooltip } from '@mui/material';
import { atom, useAtom, useAtomValue, useSetAtom } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { produce } from 'immer';
import { type ChangeEventHandler, type FC, Suspense, useCallback } from 'react';
import {
  cardSelectableFieldsAtom,
  customViewsAtom,
  dateFieldsAtom,
  descriptionFieldsAtom,
  groupFieldsAtom,
  numberFieldsAtom,
  priorityFieldsAtom,
  statusFieldsAtom,
  titleFieldsAtom,
  userFieldsAtom,
} from '@/config/states/kintone';
import {
  getConditionPropertyAtom,
  pluginConditionsAtom,
  selectedConditionIdAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { ColumnColor, RecordCreateMode } from '@/schema/plugin-config';
import DeleteButton from './condition-delete-button';

const viewIdAtom = getConditionPropertyAtom('viewId');
const titleFieldCodeAtom = getConditionPropertyAtom('titleFieldCode');
const statusFieldCodeAtom = getConditionPropertyAtom('statusFieldCode');
const assigneeFieldCodeAtom = getConditionPropertyAtom('assigneeFieldCode');
const descriptionFieldCodeAtom = getConditionPropertyAtom('descriptionFieldCode');
const columnColorsAtom = getConditionPropertyAtom('columnColors');
const cardDisplayFieldCodesAtom = getConditionPropertyAtom('cardDisplayFieldCodes');
const wipLimitAtom = getConditionPropertyAtom('wipLimit');
const sortFieldCodeAtom = getConditionPropertyAtom('sortFieldCode');
const columnGroupFieldCodeAtom = getConditionPropertyAtom('columnGroupFieldCode');
const deadlineFieldCodeAtom = getConditionPropertyAtom('deadlineFieldCode');
const priorityFieldCodeAtom = getConditionPropertyAtom('priorityFieldCode');
const priorityColorsAtom = getConditionPropertyAtom('priorityColors');
const recordCreateModeAtom = getConditionPropertyAtom('recordCreateMode');

const isRecordCreateMode = (value: string): value is RecordCreateMode =>
  value === 'standard' || value === 'simple';

const handleTitleFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(titleFieldCodeAtom, value);
});
const handleStatusFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(statusFieldCodeAtom, value);
});
const handleAssigneeFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(assigneeFieldCodeAtom, value);
});
const handleDescriptionFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(descriptionFieldCodeAtom, value);
});
const handleSortFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(sortFieldCodeAtom, value);
});
const handleColumnGroupFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(columnGroupFieldCodeAtom, value);
});
const handleDeadlineFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(deadlineFieldCodeAtom, value);
});
const handlePriorityFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(priorityFieldCodeAtom, value);
});

// ─── ビュー選択 ──────────────────────────────────

const ViewIdSelect: FC = () => {
  const views = useAtomValue(customViewsAtom);
  const [viewId, setViewId] = useAtom(viewIdAtom);

  const onChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    setViewId(e.target.value);
  };

  return (
    <TextField
      select
      label={t('config.condition.viewId.label')}
      value={viewId}
      onChange={onChange}
      sx={{ width: 250 }}
    >
      {Object.entries(views)
        .sort(([, a], [, b]) => Number(a.index) - Number(b.index))
        .map(([name, { id }], i) => (
          <MenuItem key={i} value={id}>
            {name}
          </MenuItem>
        ))}
    </TextField>
  );
};

// ─── フィールド選択 ──────────────────────────────────

const TitleFieldSelect: FC = () => {
  const fieldCode = useAtomValue(titleFieldCodeAtom);
  const onChange = useSetAtom(handleTitleFieldCodeChangeAtom);
  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={titleFieldsAtom}
      fieldCode={fieldCode}
      onChange={onChange}
      label={t('config.condition.titleFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
    />
  );
};

const StatusFieldSelect: FC = () => {
  const fieldCode = useAtomValue(statusFieldCodeAtom);
  const onChange = useSetAtom(handleStatusFieldCodeChangeAtom);
  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={statusFieldsAtom}
      fieldCode={fieldCode}
      onChange={onChange}
      label={t('config.condition.statusFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
    />
  );
};

const AssigneeFieldSelect: FC = () => {
  const fieldCode = useAtomValue(assigneeFieldCodeAtom);
  const onChange = useSetAtom(handleAssigneeFieldCodeChangeAtom);
  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={userFieldsAtom}
      fieldCode={fieldCode}
      onChange={onChange}
      label={t('config.condition.assigneeFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
    />
  );
};

const DescriptionFieldSelect: FC = () => {
  const fieldCode = useAtomValue(descriptionFieldCodeAtom);
  const onChange = useSetAtom(handleDescriptionFieldCodeChangeAtom);
  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={descriptionFieldsAtom}
      fieldCode={fieldCode}
      onChange={onChange}
      label={t('config.condition.descriptionFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
    />
  );
};

const SortFieldSelect: FC = () => {
  const fieldCode = useAtomValue(sortFieldCodeAtom);
  const onChange = useSetAtom(handleSortFieldCodeChangeAtom);
  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={numberFieldsAtom}
      fieldCode={fieldCode}
      onChange={onChange}
      label={t('config.condition.sortFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
    />
  );
};

const ColumnGroupFieldSelect: FC = () => {
  const fieldCode = useAtomValue(columnGroupFieldCodeAtom);
  const onChange = useSetAtom(handleColumnGroupFieldCodeChangeAtom);
  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={groupFieldsAtom}
      fieldCode={fieldCode}
      onChange={onChange}
      label={t('config.condition.columnGroupFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
    />
  );
};

const DeadlineFieldSelect: FC = () => {
  const fieldCode = useAtomValue(deadlineFieldCodeAtom);
  const onChange = useSetAtom(handleDeadlineFieldCodeChangeAtom);
  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={dateFieldsAtom}
      fieldCode={fieldCode}
      onChange={onChange}
      label={t('config.condition.deadlineFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
    />
  );
};

const PriorityFieldSelect: FC = () => {
  const fieldCode = useAtomValue(priorityFieldCodeAtom);
  const onChange = useSetAtom(handlePriorityFieldCodeChangeAtom);
  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={priorityFieldsAtom}
      fieldCode={fieldCode}
      onChange={onChange}
      label={t('config.condition.priorityFieldCode.label')}
      placeholder={t('config.condition.fieldPlaceholder')}
    />
  );
};

const RecordCreateModeSelect: FC = () => {
  const selectedConditionId = useAtomValue(selectedConditionIdAtom);
  const recordCreateMode = useAtomValue(recordCreateModeAtom);
  const setConditions = useSetAtom(pluginConditionsAtom);
  const safeRecordCreateMode = isRecordCreateMode(recordCreateMode) ? recordCreateMode : 'standard';

  const onChange: ChangeEventHandler<HTMLInputElement> = (event) => {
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
  };

  return (
    <TextField
      select
      label={t('config.condition.recordCreateMode.label')}
      value={safeRecordCreateMode}
      onChange={onChange}
      sx={{ width: 250 }}
    >
      <MenuItem value='standard'>{t('config.recordCreateMode.standard')}</MenuItem>
      <MenuItem value='simple'>{t('config.recordCreateMode.simple')}</MenuItem>
    </TextField>
  );
};

const PriorityColorsEditor: FC = () => {
  const [priorityColors, setPriorityColors] = useAtom(priorityColorsAtom);

  const hasColors = (priorityColors as ColumnColor[]).length > 0;

  const handleToggle = useCallback(() => {
    if (hasColors) {
      setPriorityColors([] as unknown as ColumnColor[]);
    } else {
      setPriorityColors([{ value: '', color: '#ef4444' }] as unknown as ColumnColor[]);
    }
  }, [hasColors, setPriorityColors]);

  const handleAdd = useCallback(() => {
    setPriorityColors(
      produce(priorityColors as ColumnColor[], (draft) => {
        draft.push({ value: '', color: '#ef4444' });
      })
    );
  }, [priorityColors, setPriorityColors]);

  const handleUpdateValue = useCallback(
    (index: number, value: string) => {
      setPriorityColors(
        produce(priorityColors as ColumnColor[], (draft) => {
          draft[index] = { ...draft[index]!, value };
        })
      );
    },
    [priorityColors, setPriorityColors]
  );

  const handleUpdateColor = useCallback(
    (index: number, color: string) => {
      setPriorityColors(
        produce(priorityColors as ColumnColor[], (draft) => {
          draft[index] = { ...draft[index]!, color };
        })
      );
    },
    [priorityColors, setPriorityColors]
  );

  const handleRemove = useCallback(
    (index: number) => {
      setPriorityColors(
        produce(priorityColors as ColumnColor[], (draft) => {
          draft.splice(index, 1);
        })
      );
    },
    [priorityColors, setPriorityColors]
  );

  return (
    <div>
      <EnableColorLabel>
        <input type='checkbox' checked={hasColors} onChange={handleToggle} />
        {t('config.priorityColors.enableColor')}
      </EnableColorLabel>
      {hasColors && (
        <div
          style={{
            padding: 12,
            border: '1px solid #e8e8e8',
            borderRadius: 6,
            backgroundColor: '#fff',
          }}
        >
          {(priorityColors as ColumnColor[]).map((entry, index) => (
            <ColorRow key={index}>
              <TextField
                size='small'
                label={t('config.priorityColors.colorValue')}
                value={entry.value}
                onChange={(e) => handleUpdateValue(index, e.target.value)}
                sx={{ flex: 1 }}
              />
              <ColorSwatch
                type='color'
                value={entry.color}
                onChange={(e) => handleUpdateColor(index, e.target.value)}
                title={t('config.priorityColors.colorPicker')}
              />
              <RemoveButton
                onClick={() => handleRemove(index)}
                title={t('config.priorityColors.removeColor')}
              >
                ✕
              </RemoveButton>
            </ColorRow>
          ))}
          <AddButton onClick={handleAdd}>{t('config.priorityColors.addColor')}</AddButton>
        </div>
      )}
    </div>
  );
};

// ─── カラム色エディタ ────────────────────────────

const ColorRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
`;

const ColorSwatch = styled.input`
  width: 36px;
  height: 36px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 2px;
  cursor: pointer;
  background: none;
`;

const RemoveButton = styled.button`
  border: none;
  background: none;
  color: #d32f2f;
  cursor: pointer;
  font-size: 18px;
  padding: 4px;
  line-height: 1;
  &:hover {
    color: #b71c1c;
  }
`;

const AddButton = styled.button`
  border: 1px dashed #bbb;
  background: none;
  color: #666;
  cursor: pointer;
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 12px;
  &:hover {
    background-color: #f5f5f5;
    border-color: #999;
  }
`;

const EnableColorLabel = styled.label`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #666;
  cursor: pointer;
  margin-bottom: 8px;
`;

const ColumnColorsEditor: FC = () => {
  const [columnColors, setColumnColors] = useAtom(columnColorsAtom);

  const hasColors = (columnColors as ColumnColor[]).length > 0;

  const handleToggle = useCallback(() => {
    if (hasColors) {
      setColumnColors([] as unknown as ColumnColor[]);
    } else {
      setColumnColors([{ value: '', color: '#4285F4' }] as unknown as ColumnColor[]);
    }
  }, [hasColors, setColumnColors]);

  const handleAdd = useCallback(() => {
    setColumnColors(
      produce(columnColors as ColumnColor[], (draft) => {
        draft.push({ value: '', color: '#4285F4' });
      })
    );
  }, [columnColors, setColumnColors]);

  const handleUpdateValue = useCallback(
    (index: number, value: string) => {
      setColumnColors(
        produce(columnColors as ColumnColor[], (draft) => {
          draft[index] = { ...draft[index]!, value };
        })
      );
    },
    [columnColors, setColumnColors]
  );

  const handleUpdateColor = useCallback(
    (index: number, color: string) => {
      setColumnColors(
        produce(columnColors as ColumnColor[], (draft) => {
          draft[index] = { ...draft[index]!, color };
        })
      );
    },
    [columnColors, setColumnColors]
  );

  const handleRemove = useCallback(
    (index: number) => {
      setColumnColors(
        produce(columnColors as ColumnColor[], (draft) => {
          draft.splice(index, 1);
        })
      );
    },
    [columnColors, setColumnColors]
  );

  return (
    <div>
      <EnableColorLabel>
        <input type='checkbox' checked={hasColors} onChange={handleToggle} />
        {t('config.columnColors.enableColor')}
      </EnableColorLabel>
      {hasColors && (
        <div
          style={{
            padding: 12,
            border: '1px solid #e8e8e8',
            borderRadius: 6,
            backgroundColor: '#fff',
          }}
        >
          {(columnColors as ColumnColor[]).map((entry, index) => (
            <ColorRow key={index}>
              <TextField
                size='small'
                label={t('config.columnColors.colorValue')}
                value={entry.value}
                onChange={(e) => handleUpdateValue(index, e.target.value)}
                sx={{ flex: 1 }}
              />
              <ColorSwatch
                type='color'
                value={entry.color}
                onChange={(e) => handleUpdateColor(index, e.target.value)}
                title={t('config.columnColors.colorPicker')}
              />
              <RemoveButton
                onClick={() => handleRemove(index)}
                title={t('config.columnColors.removeColor')}
              >
                ✕
              </RemoveButton>
            </ColorRow>
          ))}
          <AddButton onClick={handleAdd}>{t('config.columnColors.addColor')}</AddButton>
        </div>
      )}
    </div>
  );
};

// ─── カード表示フィールドエディタ ──────────────

const FieldRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const RemoveIconButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  background: none;
  cursor: pointer;
  color: #999;
  border-radius: 4px;
  flex-shrink: 0;
  transition:
    background 0.15s,
    color 0.15s;
  &:hover {
    background-color: #fbe9e7;
    color: #d32f2f;
  }
`;

const AddFieldButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border: 1px dashed #bdbdbd;
  background: transparent;
  border-radius: 6px;
  color: #555;
  font-size: 13px;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
  margin-top: 4px;
  &:hover {
    border-color: #1976d2;
    color: #1976d2;
    background-color: #e3f0fd;
  }
`;

interface CardFieldSelectRowProps {
  index: number;
  fieldCode: string;
  onUpdate: (index: number, value: string) => void;
  onRemove: (index: number) => void;
}

const CardFieldSelectRow: FC<CardFieldSelectRowProps> = ({
  index,
  fieldCode,
  onUpdate,
  onRemove,
}) => {
  const onChange = useCallback((value: string) => onUpdate(index, value), [index, onUpdate]);
  const handleRemove = useCallback(() => onRemove(index), [index, onRemove]);

  return (
    <FieldRow>
      <Suspense fallback={<Skeleton variant='rounded' width={400} height={56} />}>
        <JotaiFieldSelect
          fieldPropertiesAtom={cardSelectableFieldsAtom}
          fieldCode={fieldCode}
          onChange={onChange}
          label={`${t('config.cardFields.label')} ${index + 1}`}
          placeholder={t('config.condition.fieldPlaceholder')}
        />
      </Suspense>
      <Tooltip title={t('config.cardFields.remove')} placement='top' arrow>
        <RemoveIconButton onClick={handleRemove} type='button' aria-label='remove'>
          <svg width='16' height='16' viewBox='0 0 24 24' fill='currentColor'>
            <path d='M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z' />
          </svg>
        </RemoveIconButton>
      </Tooltip>
    </FieldRow>
  );
};

const CardFieldsEditor: FC = () => {
  const [cardDisplayFieldCodes, setCardDisplayFieldCodes] = useAtom(cardDisplayFieldCodesAtom);

  const handleUpdate = useCallback(
    (index: number, value: string) => {
      setCardDisplayFieldCodes(
        produce(cardDisplayFieldCodes as string[], (draft) => {
          draft[index] = value;
        })
      );
    },
    [cardDisplayFieldCodes, setCardDisplayFieldCodes]
  );

  const handleRemove = useCallback(
    (index: number) => {
      setCardDisplayFieldCodes(
        produce(cardDisplayFieldCodes as string[], (draft) => {
          draft.splice(index, 1);
        })
      );
    },
    [cardDisplayFieldCodes, setCardDisplayFieldCodes]
  );

  const handleAdd = useCallback(() => {
    setCardDisplayFieldCodes(
      produce(cardDisplayFieldCodes as string[], (draft) => {
        draft.push('');
      })
    );
  }, [cardDisplayFieldCodes, setCardDisplayFieldCodes]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {(cardDisplayFieldCodes as string[]).map((fieldCode, index) => (
        <CardFieldSelectRow
          key={index}
          index={index}
          fieldCode={fieldCode}
          onUpdate={handleUpdate}
          onRemove={handleRemove}
        />
      ))}
      <AddFieldButton onClick={handleAdd} type='button'>
        {t('config.cardFields.add')}
      </AddFieldButton>
    </div>
  );
};

// ─── WIP制限 ──────────────────────────────────

const WipLimitInput: FC = () => {
  const [wipLimit, setWipLimit] = useAtom(wipLimitAtom);

  const onChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    const value = Number(e.target.value);
    setWipLimit(Number.isNaN(value) ? 0 : Math.max(0, Math.floor(value)));
  };

  return (
    <TextField
      type='number'
      label={t('config.condition.wipLimit.label')}
      value={wipLimit}
      onChange={onChange}
      inputProps={{ min: 0, step: 1 }}
      sx={{ width: 250 }}
      helperText={t('config.condition.wipLimit.description')}
    />
  );
};

// ─── メインフォーム ──────────────────────────────────

const FieldSelectFallback: FC = () => <Skeleton variant='rounded' width={400} height={56} />;

const FormContent: FC = () => {
  const selectedConditionId = useAtomValue(selectedConditionIdAtom);

  return (
    <div key={selectedConditionId ?? 'unselected'} style={{ padding: 16 }}>
      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.basic')}</PluginFormTitle>
        <PluginFormDescription last>{t('config.form.description.viewId')}</PluginFormDescription>
        <Suspense fallback={<FieldSelectFallback />}>
          <ViewIdSelect />
        </Suspense>
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.fields')}</PluginFormTitle>
        <PluginFormDescription last>{t('config.form.description.fields')}</PluginFormDescription>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Suspense fallback={<FieldSelectFallback />}>
            <TitleFieldSelect />
          </Suspense>
          <Suspense fallback={<FieldSelectFallback />}>
            <StatusFieldSelect />
          </Suspense>
        </div>
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.columns')}</PluginFormTitle>
        <PluginFormDescription>{t('config.form.description.columns')}</PluginFormDescription>
        <PluginFormDescription last>
          {t('config.form.description.columnFieldTypes')}
        </PluginFormDescription>
        <ColumnColorsEditor />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.optional')}</PluginFormTitle>
        <PluginFormDescription last>{t('config.form.description.optional')}</PluginFormDescription>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Suspense fallback={<FieldSelectFallback />}>
            <AssigneeFieldSelect />
          </Suspense>
          <Suspense fallback={<FieldSelectFallback />}>
            <DescriptionFieldSelect />
          </Suspense>
        </div>
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.cardFields')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.form.description.cardFields')}
        </PluginFormDescription>
        <CardFieldsEditor />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.wipLimit')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.condition.wipLimit.description')}
        </PluginFormDescription>
        <WipLimitInput />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.sort')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.form.description.sortFieldCode')}
        </PluginFormDescription>
        <Suspense fallback={<FieldSelectFallback />}>
          <SortFieldSelect />
        </Suspense>
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.deadline')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.form.description.deadlineFieldCode')}
        </PluginFormDescription>
        <Suspense fallback={<FieldSelectFallback />}>
          <DeadlineFieldSelect />
        </Suspense>
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.priority')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.form.description.priorityFieldCode')}
        </PluginFormDescription>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Suspense fallback={<FieldSelectFallback />}>
            <PriorityFieldSelect />
          </Suspense>
          <PriorityColorsEditor />
        </div>
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.columnGroup')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.form.description.columnGroupFieldCode')}
        </PluginFormDescription>
        <Suspense fallback={<FieldSelectFallback />}>
          <ColumnGroupFieldSelect />
        </Suspense>
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.recordCreateMode')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.form.description.recordCreateMode')}
        </PluginFormDescription>
        <RecordCreateModeSelect />
      </PluginFormSection>
      <DeleteButton />
    </div>
  );
};

export default function FormContainer() {
  return <FormContent />;
}
