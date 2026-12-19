import {
  FieldCombobox,
  IconButton,
  SelectField,
  Skeleton,
  TextField,
  Tooltip,
} from '@repo/design-system';
import { produce } from 'immer';
import { useAtomValue, useSetAtom } from 'jotai';
import { ArrowRight, Link2, Plus, Trash2 } from 'lucide-react';
import { type FC, Suspense, useState } from 'react';
import { EmbeddableInput as PrimitiveEmbeddableInput } from '@/config/components/embeddable-input';
import { bindingsAtom } from '@/config/states/plugin';
import { isValidCalcExpression } from '@/lib/calc-parser';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { getNewBinding } from '@/lib/plugin';
import type { Binding, BindingType } from '@/schema/plugin-config';
import {
  bindableAppFieldsAtom,
  currentAppDateFieldsAtom,
  currentAppNumberFieldsAtom,
  dstAppFieldsState,
} from '../../../states/kintone';

const fieldLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

const BINDING_TYPE_OPTIONS: { value: BindingType; label: () => string }[] = [
  { value: 'field', label: () => t('config.condition.bindings.type.field') },
  { value: 'fixed', label: () => t('config.condition.bindings.type.fixed') },
  { value: 'concat', label: () => t('config.condition.bindings.type.concat') },
  { value: 'calc', label: () => t('config.condition.bindings.type.calc') },
  { value: 'date_offset', label: () => t('config.condition.bindings.type.date_offset') },
];

const EmbeddableInput: FC<{
  value: string;
  onChange: (value: string) => void;
}> = ({ value, onChange }) => {
  const fields = useAtomValue(bindableAppFieldsAtom);
  return <PrimitiveEmbeddableInput value={value} onChange={onChange} fieldProperties={fields} />;
};

const NumberEmbeddableInput: FC<{
  value: string;
  onChange: (value: string) => void;
}> = ({ value, onChange }) => {
  const fields = useAtomValue(currentAppNumberFieldsAtom);
  return <PrimitiveEmbeddableInput value={value} onChange={onChange} fieldProperties={fields} />;
};

const BindingTypeSelect: FC<{
  value: BindingType;
  onChange: (value: BindingType) => void;
}> = ({ value, onChange }) => (
  <SelectField
    value={value}
    label={t('config.condition.bindings.type.label')}
    width='sm'
    options={BINDING_TYPE_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label() }))}
    onChange={(event) => onChange(event.currentTarget.value as BindingType)}
  />
);

const SrcFieldSelect: FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => {
  const fields = useAtomValue(bindableAppFieldsAtom);
  return (
    <FieldCombobox
      fields={fields}
      label={label}
      value={value}
      lang={fieldLang}
      width='md'
      onChange={(code) => onChange(code)}
    />
  );
};

const DateSrcFieldSelect: FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => {
  const fields = useAtomValue(currentAppDateFieldsAtom);
  return (
    <FieldCombobox
      fields={fields}
      label={label}
      value={value}
      lang={fieldLang}
      width='md'
      onChange={(code) => onChange(code)}
    />
  );
};

const DstFieldSelect: FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => {
  const fields = useAtomValue(dstAppFieldsState);
  return (
    <FieldCombobox
      fields={fields}
      label={label}
      value={value}
      lang={fieldLang}
      width='md'
      onChange={(code) => onChange(code)}
    />
  );
};

type BindingInputProps = {
  binding: Binding;
  index: number;
  setBindings: (bindings: Binding[]) => void;
  bindings: Binding[];
};

/** type='field': ソースフィールド → デストフィールド */
const FieldBindingInputs: FC<BindingInputProps> = ({ binding, index, setBindings, bindings }) => (
  <div className='flex flex-1 flex-wrap items-center gap-3'>
    <SrcFieldSelect
      label={t('config.condition.bindings.src.label')}
      value={binding.srcFieldCode ?? ''}
      onChange={(value) =>
        setBindings(
          produce(bindings, (draft) => {
            draft[index]!.srcFieldCode = value;
          })
        )
      }
    />
    <Link2 className='size-4 shrink-0 text-fg-muted' aria-hidden='true' />
    <DstFieldSelect
      label={t('config.condition.bindings.dst.label')}
      value={binding.dstFieldCode}
      onChange={(value) =>
        setBindings(
          produce(bindings, (draft) => {
            draft[index]!.dstFieldCode = value;
          })
        )
      }
    />
  </div>
);

/** type='fixed': 固定値入力 → デストフィールド */
const FixedBindingInputs: FC<BindingInputProps> = ({ binding, index, setBindings, bindings }) => (
  <div className='flex flex-1 flex-wrap items-center gap-3'>
    <TextField
      label={t('config.condition.bindings.fixed.label')}
      placeholder={t('config.condition.bindings.fixed.placeholder')}
      value={binding.fixedValue ?? ''}
      width='md'
      onChange={(event) =>
        setBindings(
          produce(bindings, (draft) => {
            draft[index]!.fixedValue = event.currentTarget.value;
          })
        )
      }
    />
    <ArrowRight className='size-4 shrink-0 text-fg-muted' aria-hidden='true' />
    <DstFieldSelect
      label={t('config.condition.bindings.dst.label')}
      value={binding.dstFieldCode}
      onChange={(value) =>
        setBindings(
          produce(bindings, (draft) => {
            draft[index]!.dstFieldCode = value;
          })
        )
      }
    />
  </div>
);

/** type='concat': 文字列結合式 (EmbeddableInput) → デストフィールド */
const ConcatBindingInputs: FC<BindingInputProps> = ({ binding, index, setBindings, bindings }) => (
  <div className='flex flex-1 flex-col gap-1'>
    <div className='flex flex-wrap items-center gap-3'>
      <div className='min-w-0 max-w-full'>
        <EmbeddableInput
          value={binding.concatExpression ?? ''}
          onChange={(value) =>
            setBindings(
              produce(bindings, (draft) => {
                draft[index]!.concatExpression = value;
              })
            )
          }
        />
      </div>
      <ArrowRight className='size-4 shrink-0 text-fg-muted' aria-hidden='true' />
      <DstFieldSelect
        label={t('config.condition.bindings.dst.label')}
        value={binding.dstFieldCode}
        onChange={(value) =>
          setBindings(
            produce(bindings, (draft) => {
              draft[index]!.dstFieldCode = value;
            })
          )
        }
      />
    </div>
    <p className='m-0 pl-1 text-xs text-fg-muted'>{t('config.condition.bindings.concat.hint')}</p>
  </div>
);

/** type='calc': 計算式 (EmbeddableInput) → デストフィールド（入力時に検証） */
const CalcBindingInputs: FC<BindingInputProps> = ({ binding, index, setBindings, bindings }) => {
  const [isValid, setIsValid] = useState(() => isValidCalcExpression(binding.calcExpression ?? ''));

  const handleChange = (value: string) => {
    setIsValid(isValidCalcExpression(value));
    setBindings(
      produce(bindings, (draft) => {
        draft[index]!.calcExpression = value;
      })
    );
  };

  return (
    <div className='flex flex-1 flex-col gap-1'>
      <div className='flex flex-wrap items-center gap-3'>
        <div className='min-w-0 max-w-full'>
          <NumberEmbeddableInput value={binding.calcExpression ?? ''} onChange={handleChange} />
          {!isValid && (
            <p className='m-0 mt-1 pl-1 text-xs font-medium text-destructive-fg-soft'>
              {t('config.condition.bindings.calc.invalidExpression')}
            </p>
          )}
        </div>
        <ArrowRight className='size-4 shrink-0 text-fg-muted' aria-hidden='true' />
        <DstFieldSelect
          label={t('config.condition.bindings.dst.label')}
          value={binding.dstFieldCode}
          onChange={(value) =>
            setBindings(
              produce(bindings, (draft) => {
                draft[index]!.dstFieldCode = value;
              })
            )
          }
        />
      </div>
      <p className='m-0 pl-1 text-xs text-fg-muted'>{t('config.condition.bindings.calc.hint')}</p>
    </div>
  );
};

/** type='date_offset': 日付フィールド + オフセット量・単位 → デストフィールド */
const DateOffsetBindingInputs: FC<BindingInputProps> = ({
  binding,
  index,
  setBindings,
  bindings,
}) => (
  <div className='flex flex-1 flex-col gap-1'>
    <div className='flex flex-wrap items-center gap-3'>
      <DateSrcFieldSelect
        label={t('config.condition.bindings.date_offset.srcField')}
        value={binding.dateOffsetSrcFieldCode ?? ''}
        onChange={(value) =>
          setBindings(
            produce(bindings, (draft) => {
              draft[index]!.dateOffsetSrcFieldCode = value;
            })
          )
        }
      />
      <TextField
        label={t('config.condition.bindings.date_offset.offsetValue')}
        type='number'
        step={1}
        width='xs'
        tabularNums
        value={binding.dateOffsetValue ?? 0}
        onChange={(event) =>
          setBindings(
            produce(bindings, (draft) => {
              draft[index]!.dateOffsetValue = Number(event.currentTarget.value);
            })
          )
        }
      />
      <SelectField
        label={t('config.condition.bindings.date_offset.offsetUnit')}
        value={binding.dateOffsetUnit ?? 'day'}
        width='xs'
        options={[
          { value: 'day', label: t('config.condition.bindings.date_offset.unit.day') },
          { value: 'month', label: t('config.condition.bindings.date_offset.unit.month') },
          { value: 'year', label: t('config.condition.bindings.date_offset.unit.year') },
        ]}
        onChange={(event) =>
          setBindings(
            produce(bindings, (draft) => {
              draft[index]!.dateOffsetUnit = event.currentTarget.value as 'day' | 'month' | 'year';
            })
          )
        }
      />
      <ArrowRight className='size-4 shrink-0 text-fg-muted' aria-hidden='true' />
      <DstFieldSelect
        label={t('config.condition.bindings.dst.label')}
        value={binding.dstFieldCode}
        onChange={(value) =>
          setBindings(
            produce(bindings, (draft) => {
              draft[index]!.dstFieldCode = value;
            })
          )
        }
      />
    </div>
    <p className='m-0 pl-1 text-xs text-fg-muted'>
      {t('config.condition.bindings.date_offset.hint')}
    </p>
  </div>
);

const Rows: FC = () => {
  const bindings = useAtomValue(bindingsAtom);
  const setBindings = useSetAtom(bindingsAtom);

  const onTypeChange = (index: number, newType: BindingType) => {
    setBindings(
      produce(bindings, (draft) => {
        const existing = draft[index];
        if (!existing) return;
        const base = { id: existing.id, dstFieldCode: existing.dstFieldCode };
        switch (newType) {
          case 'field':
            draft[index] = { ...base, type: 'field', srcFieldCode: '' };
            break;
          case 'fixed':
            draft[index] = { ...base, type: 'fixed', fixedValue: '' };
            break;
          case 'concat':
            draft[index] = { ...base, type: 'concat', concatExpression: '' };
            break;
          case 'calc':
            draft[index] = { ...base, type: 'calc', calcExpression: '' };
            break;
          case 'date_offset':
            draft[index] = {
              ...base,
              type: 'date_offset',
              dateOffsetSrcFieldCode: '',
              dateOffsetValue: 0,
              dateOffsetUnit: 'day',
            };
            break;
        }
      })
    );
  };

  const addItem = (index: number) => {
    const next = [...bindings];
    next.splice(index + 1, 0, getNewBinding());
    setBindings(next);
  };

  const deleteItem = (index: number) => {
    setBindings(bindings.filter((_, i) => i !== index));
  };

  return (
    <div className='grid gap-4'>
      {bindings.map((binding, index) => {
        const bindingType: BindingType = binding.type ?? 'field';
        const inputProps: BindingInputProps = { binding, index, setBindings, bindings };

        return (
          <div key={binding.id} className='flex items-start gap-3'>
            <BindingTypeSelect
              value={bindingType}
              onChange={(value) => onTypeChange(index, value)}
            />
            {bindingType === 'field' && <FieldBindingInputs {...inputProps} />}
            {bindingType === 'fixed' && <FixedBindingInputs {...inputProps} />}
            {bindingType === 'concat' && <ConcatBindingInputs {...inputProps} />}
            {bindingType === 'calc' && <CalcBindingInputs {...inputProps} />}
            {bindingType === 'date_offset' && <DateOffsetBindingInputs {...inputProps} />}
            <div className='flex shrink-0 items-center gap-1 pt-2'>
              <Tooltip content={t('config.condition.bindings.add')}>
                <IconButton
                  size='sm'
                  aria-label={t('config.condition.bindings.add')}
                  onClick={() => addItem(index)}
                >
                  <Plus className='size-4' strokeWidth={1.75} aria-hidden='true' />
                </IconButton>
              </Tooltip>
              {bindings.length > 1 && (
                <Tooltip content={t('config.condition.bindings.delete')}>
                  <IconButton
                    size='sm'
                    tone='destructive'
                    aria-label={t('config.condition.bindings.delete')}
                    onClick={() => deleteItem(index)}
                  >
                    <Trash2 className='size-4' strokeWidth={1.75} aria-hidden='true' />
                  </IconButton>
                </Tooltip>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Container: FC = () => {
  return (
    <Suspense
      fallback={
        <div className='grid gap-3'>
          <Skeleton width='full' height='input' />
          <Skeleton width='full' height='input' />
        </div>
      }
    >
      <Rows />
    </Suspense>
  );
};

export default Container;
