import {
  Alert,
  Button,
  Card,
  FieldCombobox,
  FormSection,
  IconButton,
  Inline,
  NumberField,
  Skeleton,
  SliderField,
  Stack,
  Tooltip,
} from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { type FC, Suspense } from 'react';
import { subtableFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewFieldCondition } from '@/lib/plugin';
import DeleteButton from './condition-delete-button';

const targetSubtableCodeAtom = getConditionPropertyAtom('targetSubtableCode');
const fieldsAtom = getConditionPropertyAtom('fields');

const SubtableSelect: FC = () => {
  const subtables = useAtomValue(subtableFieldsAtom);
  const [targetSubtableCode, setTargetSubtableCode] = useAtom(targetSubtableCodeAtom);
  const setFields = useSetAtom(fieldsAtom);

  const handleChange = (nextCode: string) => {
    if (nextCode !== targetSubtableCode) {
      setTargetSubtableCode(nextCode);
      setFields([getNewFieldCondition()]);
    }
  };

  return (
    <FieldCombobox
      label={t('config.form.subtable.label')}
      fields={subtables}
      value={targetSubtableCode}
      onChange={handleChange}
      width='lg'
    />
  );
};

const SubtableFieldsEditor: FC = () => {
  const subtables = useAtomValue(subtableFieldsAtom);
  const targetSubtableCode = useAtomValue(targetSubtableCodeAtom);
  const [fieldSettings, setFieldSettings] = useAtom(fieldsAtom);

  const selectedSubtable = subtables.find((subtable) => subtable.code === targetSubtableCode);
  const innerFields = selectedSubtable ? Object.values(selectedSubtable.fields) : [];

  if (!targetSubtableCode) {
    return <Alert tone='info'>{t('config.form.fields.selectSubtableFirst')}</Alert>;
  }

  const handleUpdate = (index: number, patch: Partial<{ code: string; width: number }>) => {
    setFieldSettings((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const handleAdd = () => {
    setFieldSettings((prev) => [...prev, getNewFieldCondition()]);
  };

  const handleDelete = (index: number) => {
    setFieldSettings((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <Stack gap='sm'>
      {fieldSettings.map((setting, index) => (
        <Card key={index} padding='sm'>
          <Inline gap='md' align='center' wrap>
            <FieldCombobox
              label={t('config.form.fields.fieldLabel')}
              fields={innerFields}
              value={setting.code}
              onChange={(code) => handleUpdate(index, { code })}
              width='md'
            />
            <SliderField
              label={t('config.form.fields.widthLabel')}
              value={setting.width}
              onValueChange={(width) => handleUpdate(index, { width })}
              min={0}
              max={1000}
              step={1}
              formatValue={(value) =>
                value === 0 ? t('config.form.fields.hiddenBadge') : `${value}px`
              }
              width='md'
            />
            <NumberField
              label={t('config.form.fields.widthNumberLabel')}
              value={setting.width}
              onValueChange={(width) => handleUpdate(index, { width })}
              min={0}
              max={1000}
              step={10}
              allowDecimal={false}
              endAdornment='px'
              width='sm'
            />
            {fieldSettings.length > 1 && (
              <Tooltip content={t('config.form.fields.delete')}>
                <IconButton
                  aria-label={t('config.form.fields.delete')}
                  tone='destructive'
                  size='sm'
                  onClick={() => handleDelete(index)}
                >
                  <Trash2 className='size-4' />
                </IconButton>
              </Tooltip>
            )}
          </Inline>
        </Card>
      ))}
      <div>
        <Button
          variant='outline'
          size='sm'
          startIcon={<Plus className='size-4' />}
          onClick={handleAdd}
        >
          {t('config.form.fields.add')}
        </Button>
      </div>
    </Stack>
  );
};

export default function Form() {
  return (
    <Stack gap='lg'>
      <FormSection
        title={t('config.form.subtable.title')}
        description={t('config.form.subtable.description')}
      >
        <Suspense fallback={<Skeleton width='lg' height='input' />}>
          <SubtableSelect />
        </Suspense>
      </FormSection>

      <FormSection
        title={t('config.form.fields.title')}
        description={t('config.form.fields.description')}
      >
        <Suspense fallback={<Skeleton width='full' height='lg' />}>
          <SubtableFieldsEditor />
        </Suspense>
      </FormSection>

      <DeleteButton />
    </Stack>
  );
}
