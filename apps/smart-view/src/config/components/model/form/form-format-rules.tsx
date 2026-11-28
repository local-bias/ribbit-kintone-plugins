import styled from '@emotion/styled';
import { useArray } from '@konomi-app/kintone-utilities-jotai';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import {
  Autocomplete,
  Box,
  IconButton,
  MenuItem,
  Skeleton,
  TextField,
  Tooltip,
} from '@mui/material';
import { useAtomValue } from '@repo/jotai';
import { useAtomCallback } from '@repo/jotai/utils';
import {
  type FieldCondition,
  FieldConditionInput,
  type FieldConditionValue,
  type GroupOption,
  type OrganizationOption,
  type UserOption,
} from '@repo/kintone-react';
import { produce } from 'immer';
import { type FC, Suspense, useCallback, useMemo } from 'react';
import { smartViewEdition } from '#edition';
import { appFieldsAtom, type ViewFieldProperty } from '@/config/states/app-fields';
import {
  cybozuGroupsAtom,
  cybozuOrganizationsState,
  cybozuUsersAtom,
} from '@/config/states/cybozu';
import { formatRulesAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { getNewFormatRule, TARGET_EDIT_DELETE_ICON, TARGET_FILE_ICON } from '@/lib/plugin';
import type { PluginFormatRule } from '@/schema/plugin-config';

const Row = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;

  &:not(:last-of-type) {
    margin-bottom: 4px;
    padding-bottom: 12px;
    border-bottom: 1px solid #0001;
  }
`;

const ColorInput = styled.input`
  width: 40px;
  height: 40px;
  padding: 2px;
  border: 1px solid #ccc;
  border-radius: 4px;
  cursor: pointer;
  background: none;

  &::-webkit-color-swatch-wrapper {
    padding: 2px;
  }
  &::-webkit-color-swatch {
    border: none;
    border-radius: 2px;
  }
`;

type SpecialTargetOption = { code: string; label: string; isSpecial: true };
type FieldTargetOption = ViewFieldProperty & { isSpecial: false };
type TargetFieldOption = SpecialTargetOption | FieldTargetOption;

const FIXED_TARGET_OPTIONS: SpecialTargetOption[] = [
  {
    code: TARGET_FILE_ICON,
    label: t('config.app.form.formatRules.targetFieldCode.fileIcon'),
    isSpecial: true,
  },
  {
    code: TARGET_EDIT_DELETE_ICON,
    label: t('config.app.form.formatRules.targetFieldCode.editDeleteIcon'),
    isSpecial: true,
  },
];

function TargetFieldSelect({
  fieldCode,
  index,
  label,
  onChange,
}: {
  fieldCode: string;
  index: number;
  label: string;
  onChange: (index: number, value: string) => void;
}) {
  const fields = useAtomValue(appFieldsAtom);

  const options: TargetFieldOption[] = useMemo(
    () => [
      ...FIXED_TARGET_OPTIONS,
      ...fields.map((f): FieldTargetOption => ({ ...f, isSpecial: false })),
    ],
    [fields]
  );

  const value = options.find((o) => o.code === fieldCode) ?? null;

  return (
    <Autocomplete<TargetFieldOption>
      value={value}
      sx={{ width: '250px' }}
      options={options}
      isOptionEqualToValue={(option, v) => option.code === v.code}
      getOptionLabel={(option) =>
        option.isSpecial ? option.label : `${option.label}(${option.code})`
      }
      onChange={(_, option) => onChange(index, option?.code ?? '')}
      renderOption={(props, option) => {
        const { key, ...optionProps } = props;
        return (
          <Box key={key} component='li' {...optionProps}>
            <div className='grid'>
              {!option.isSpecial && (
                <div className='text-xs text-gray-400'>
                  {t('common.autocomplete.options.fieldCode', option.code)}
                </div>
              )}
              {option.label}
            </div>
          </Box>
        );
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          slotProps={{ inputLabel: { shrink: true } }}
          variant='outlined'
          color='primary'
        />
      )}
    />
  );
}

function TargetFieldSelectContainer(props: {
  fieldCode: string;
  index: number;
  label: string;
  onChange: (index: number, value: string) => void;
}) {
  return (
    <Suspense fallback={<Skeleton variant='rounded' width={250} height={56} />}>
      <TargetFieldSelect {...props} />
    </Suspense>
  );
}

const FormatRuleRow: FC<{
  rule: PluginFormatRule;
  index: number;
  deletable: boolean;
  addable: boolean;
}> = ({ rule, index, deletable, addable }) => {
  const { addItem, deleteItem } = useArray<PluginFormatRule>(formatRulesAtom);
  const fields = useAtomValue(appFieldsAtom);
  const cybozuUsers = useAtomValue(cybozuUsersAtom);
  const cybozuOrganizations = useAtomValue(cybozuOrganizationsState);
  const cybozuGroups = useAtomValue(cybozuGroupsAtom);

  const users = useMemo<UserOption[]>(
    () => cybozuUsers.map((u) => ({ code: u.code, name: u.name })),
    [cybozuUsers]
  );
  const organizations = useMemo<OrganizationOption[]>(
    () => cybozuOrganizations.map((o) => ({ code: o.code, name: o.name })),
    [cybozuOrganizations]
  );
  const groups = useMemo<GroupOption[]>(
    () => cybozuGroups.map((g) => ({ code: g.code, name: g.name })),
    [cybozuGroups]
  );

  const conditionValue: FieldConditionValue = {
    fieldCode: rule.fieldCode,
    ...rule.condition,
  } as FieldConditionValue;

  const onConditionChange = useAtomCallback(
    useCallback((_, set, i: number, updated: FieldConditionValue) => {
      set(formatRulesAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          const { fieldCode, ...condition } = updated;
          draftItem.fieldCode = fieldCode;
          draftItem.condition = condition as FieldCondition;
        })
      );
    }, [])
  );

  const onTargetTypeChange = useAtomCallback(
    useCallback((_, set, i: number, value: string) => {
      set(formatRulesAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.targetType = value as 'row' | 'cell';
        })
      );
    }, [])
  );

  const onTargetFieldCodeChange = useAtomCallback(
    useCallback((_, set, i: number, value: string) => {
      set(formatRulesAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.targetFieldCode = value;
        })
      );
    }, [])
  );

  const onBackgroundColorChange = useAtomCallback(
    useCallback((_, set, i: number, value: string) => {
      set(formatRulesAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.backgroundColor = value;
        })
      );
    }, [])
  );

  const onFontColorChange = useAtomCallback(
    useCallback((_, set, i: number, value: string) => {
      set(formatRulesAtom, (current) =>
        produce(current, (draft) => {
          const draftItem = draft[i];
          if (!draftItem) {
            return;
          }
          draftItem.fontColor = value;
        })
      );
    }, [])
  );

  return (
    <Row>
      <FieldConditionInput
        fields={fields}
        value={conditionValue}
        onChange={(updated) => onConditionChange(index, updated)}
        lang={LANGUAGE}
        users={users}
        organizations={organizations}
        groups={groups}
      />
      <TextField
        select
        label={t('config.app.form.formatRules.targetType.label')}
        color='primary'
        value={rule.targetType}
        sx={{ width: '150px' }}
        onChange={(e) => onTargetTypeChange(index, e.target.value)}
      >
        <MenuItem value='row'>{t('config.app.form.formatRules.targetType.row')}</MenuItem>
        <MenuItem value='cell'>{t('config.app.form.formatRules.targetType.cell')}</MenuItem>
      </TextField>
      {rule.targetType === 'cell' && (
        <TargetFieldSelectContainer
          fieldCode={rule.targetFieldCode}
          index={index}
          label={t('config.app.form.formatRules.targetFieldCode.label')}
          onChange={onTargetFieldCodeChange}
        />
      )}
      <div className='flex items-center gap-2'>
        <div className='grid gap-1 text-center'>
          <span className='text-xs text-gray-500'>
            {t('config.app.form.formatRules.backgroundColor.label')}
          </span>
          <ColorInput
            type='color'
            value={rule.backgroundColor || '#ffffff'}
            onChange={(e) => onBackgroundColorChange(index, e.target.value)}
          />
        </div>
        <div className='grid gap-1 text-center'>
          <span className='text-xs text-gray-500'>
            {t('config.app.form.formatRules.fontColor.label')}
          </span>
          <ColorInput
            type='color'
            value={rule.fontColor || '#000000'}
            onChange={(e) => onFontColorChange(index, e.target.value)}
          />
        </div>
      </div>
      {addable ? (
        <Tooltip title={t('config.app.form.formatRules.add')}>
          <IconButton
            size='small'
            onClick={() => addItem({ index: index + 1, newItem: getNewFormatRule() })}
          >
            <AddIcon fontSize='small' />
          </IconButton>
        </Tooltip>
      ) : (
        <Tooltip title={t('common.config.freeEdition.singleRuleOnly')}>
          <div>
            <IconButton size='small' disabled>
              <AddIcon fontSize='small' />
            </IconButton>
          </div>
        </Tooltip>
      )}
      {deletable && (
        <IconButton size='small' onClick={() => deleteItem(index)}>
          <DeleteIcon fontSize='small' />
        </IconButton>
      )}
    </Row>
  );
};

const FormatRuleRowContainer: FC<{
  rule: PluginFormatRule;
  index: number;
  deletable: boolean;
  addable: boolean;
}> = (props) => (
  <Suspense
    fallback={
      <Row>
        <Skeleton variant='rounded' width={250} height={56} />
        <Skeleton variant='rounded' width={220} height={56} />
        <Skeleton variant='rounded' width={150} height={56} />
      </Row>
    }
  >
    <FormatRuleRow {...props} />
  </Suspense>
);

const FormatRulesFormInner: FC = () => {
  const formatRules = useAtomValue(formatRulesAtom);
  const { addItem } = useArray<PluginFormatRule>(formatRulesAtom);

  if (formatRules.length === 0) {
    return (
      <div>
        <Tooltip title={t('config.app.form.formatRules.add')}>
          <IconButton
            size='small'
            onClick={() => addItem({ index: 0, newItem: getNewFormatRule() })}
          >
            <AddIcon fontSize='small' />
          </IconButton>
        </Tooltip>
      </div>
    );
  }

  const maxFormatRules = smartViewEdition.limits.maxFormatRules;
  const addable = maxFormatRules === null || formatRules.length < maxFormatRules;

  return (
    <>
      {formatRules.map((rule, i) => (
        <FormatRuleRowContainer
          key={rule.id}
          rule={rule}
          index={i}
          deletable={formatRules.length > 0}
          addable={addable}
        />
      ))}
    </>
  );
};

const FormatRulesForm: FC = () => (
  <div className='grid gap-2'>
    <Suspense
      fallback={Array.from({ length: 2 }, (_, i) => (
        <Row key={i}>
          <Skeleton variant='rounded' width={250} height={56} />
          <Skeleton variant='rounded' width={220} height={56} />
          <Skeleton variant='rounded' width={150} height={56} />
        </Row>
      ))}
    >
      <FormatRulesFormInner />
    </Suspense>
  </div>
);

export default FormatRulesForm;
