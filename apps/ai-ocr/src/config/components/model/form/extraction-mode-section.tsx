import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import {
  Alert,
  Button,
  Card,
  FieldCombobox,
  FormDescription,
  FormSection,
  IconButton,
  MultiFieldCombobox,
  SegmentedControl,
  Skeleton,
  Stack,
  SwitchRow,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Plus, Trash2 } from 'lucide-react';
import { Suspense } from 'react';
import {
  autoExcludableFieldsAtom,
  lookupDestinationCodesAtom,
  subtableFieldsAtom,
  writableTopLevelFieldsAtom,
} from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { isWritableOcrFieldProperty } from '@/lib/ocr/field-schema';
import {
  type ExecutionMode,
  getNewSpecifiedField,
  getNewSpecifiedSubtable,
  getNewSpecifiedSubtableColumn,
  type SpecifiedFieldMapping,
  type SpecifiedSubtableMapping,
} from '@/schema/plugin-config';

const executionModeAtom = getConditionPropertyAtom('executionMode');
const specifiedFieldsAtom = getConditionPropertyAtom('specifiedFields');
const specifiedSubtablesAtom = getConditionPropertyAtom('specifiedSubtables');
const autoMappingAtom = getConditionPropertyAtom('autoMapping');

const FIELD_LANG = LANGUAGE === 'en' ? 'en' : 'ja';

function AutoMappingFields() {
  const [autoMapping, setAutoMapping] = useAtom(autoMappingAtom);
  const excludableFields = useAtomValue(autoExcludableFieldsAtom);

  return (
    <Stack gap='md'>
      <Alert tone='info'>{t('config.condition.auto.help')}</Alert>
      <SwitchRow
        checked={autoMapping.includeSubtables}
        onCheckedChange={(checked) => setAutoMapping({ ...autoMapping, includeSubtables: checked })}
        label={t('config.condition.auto.includeSubtables')}
      />
      <MultiFieldCombobox
        label={t('config.condition.auto.excludedFields')}
        placeholder={t('config.condition.auto.excludedFields.placeholder')}
        fields={excludableFields}
        values={autoMapping.excludedFieldCodes}
        onChange={(codes) => setAutoMapping({ ...autoMapping, excludedFieldCodes: codes })}
        lang={FIELD_LANG}
        width='lg'
      />
    </Stack>
  );
}

function SpecifiedFieldsEditor() {
  const [fields, setFields] = useAtom(specifiedFieldsAtom);
  const writableFields = useAtomValue(writableTopLevelFieldsAtom);

  const updateRow = (index: number, patch: Partial<SpecifiedFieldMapping>) => {
    setFields(fields.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const removeRow = (index: number) => {
    setFields(fields.filter((_, i) => i !== index));
  };

  const addRow = () => {
    setFields([...fields, getNewSpecifiedField()]);
  };

  return (
    <Stack gap='sm'>
      <div className='text-sm font-medium text-fg'>
        {t('config.condition.specified.fieldsTitle')}
      </div>
      <Stack gap='sm'>
        {fields.map((item, index) => (
          <Card key={item.id} padding='sm'>
            <div className='flex flex-col gap-3 sm:flex-row sm:items-start'>
              <div className='min-w-0 flex-1'>
                <FieldCombobox
                  label={t('config.condition.specified.fieldLabel')}
                  placeholder={t('config.condition.specified.fieldPlaceholder')}
                  fields={writableFields}
                  value={item.fieldCode}
                  onChange={(code) => updateRow(index, { fieldCode: code })}
                  lang={FIELD_LANG}
                  width='full'
                />
              </div>
              <div className='min-w-0 flex-1'>
                <TextField
                  label={t('config.condition.specified.instructionLabel')}
                  placeholder={t('config.condition.specified.instructionPlaceholder')}
                  value={item.instruction}
                  onChange={(event) => updateRow(index, { instruction: event.target.value })}
                  width='full'
                />
              </div>
              <div className='flex items-center justify-end sm:pt-2'>
                <IconButton
                  size='sm'
                  aria-label={t('config.condition.specified.remove')}
                  onClick={() => removeRow(index)}
                >
                  <Trash2 className='size-4' strokeWidth={1.75} />
                </IconButton>
              </div>
            </div>
          </Card>
        ))}
      </Stack>
      <div>
        <Button
          variant='outline'
          size='sm'
          startIcon={<Plus className='size-3.5' strokeWidth={1.75} />}
          onClick={addRow}
        >
          {t('config.condition.specified.addField')}
        </Button>
      </div>
    </Stack>
  );
}

function SpecifiedSubtablesEditor() {
  const [subtables, setSubtables] = useAtom(specifiedSubtablesAtom);
  const appSubtables = useAtomValue(subtableFieldsAtom);
  const lookupDestinations = useAtomValue(lookupDestinationCodesAtom);

  const subtableMap = new Map<string, Extract<kintoneAPI.FieldProperty, { type: 'SUBTABLE' }>>(
    appSubtables.map((st) => [st.code, st])
  );

  const updateTable = (index: number, patch: Partial<SpecifiedSubtableMapping>) => {
    setSubtables(subtables.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const removeTable = (index: number) => {
    setSubtables(subtables.filter((_, i) => i !== index));
  };

  const addTable = () => {
    setSubtables([...subtables, getNewSpecifiedSubtable()]);
  };

  return (
    <Stack gap='sm'>
      <div className='text-sm font-medium text-fg'>
        {t('config.condition.specified.subtablesTitle')}
      </div>
      <Stack gap='md'>
        {subtables.map((table, tableIdx) => {
          const schemaTable = subtableMap.get(table.tableCode);
          const writableColumns = schemaTable
            ? Object.values(schemaTable.fields).filter((col) =>
                isWritableOcrFieldProperty(col, lookupDestinations)
              )
            : [];

          return (
            <Card key={table.id} padding='md'>
              <Stack gap='md'>
                <div className='flex flex-col gap-3 sm:flex-row sm:items-start'>
                  <div className='min-w-0 flex-1'>
                    <FieldCombobox
                      label={t('config.condition.specified.subtableLabel')}
                      placeholder={t('config.condition.specified.subtablePlaceholder')}
                      fields={appSubtables}
                      value={table.tableCode}
                      onChange={(code) =>
                        updateTable(tableIdx, {
                          tableCode: code,
                          columns: [getNewSpecifiedSubtableColumn()],
                        })
                      }
                      lang={FIELD_LANG}
                      width='full'
                    />
                  </div>
                  <div className='min-w-0 flex-1'>
                    <TextField
                      label={t('config.condition.specified.subtableInstruction')}
                      placeholder={t('config.condition.specified.subtableInstructionPlaceholder')}
                      value={table.instruction}
                      onChange={(event) =>
                        updateTable(tableIdx, { instruction: event.target.value })
                      }
                      width='full'
                    />
                  </div>
                  <div className='flex items-center justify-end sm:pt-2'>
                    <IconButton
                      size='sm'
                      aria-label={t('config.condition.specified.remove')}
                      onClick={() => removeTable(tableIdx)}
                    >
                      <Trash2 className='size-4' strokeWidth={1.75} />
                    </IconButton>
                  </div>
                </div>

                {table.tableCode && (
                  <Stack gap='xs'>
                    {table.columns.map((col, colIdx) => (
                      <div
                        key={col.id}
                        className='flex flex-col gap-2 border-l-2 border-border pl-3 sm:flex-row sm:items-start'
                      >
                        <div className='min-w-0 flex-1'>
                          <FieldCombobox
                            label={t('config.condition.specified.columnLabel')}
                            placeholder={t('config.condition.specified.columnPlaceholder')}
                            fields={writableColumns}
                            value={col.fieldCode}
                            onChange={(code) => {
                              const nextCols = table.columns.map((c, idx) =>
                                idx === colIdx ? { ...c, fieldCode: code } : c
                              );
                              updateTable(tableIdx, { columns: nextCols });
                            }}
                            lang={FIELD_LANG}
                            width='full'
                          />
                        </div>
                        <div className='min-w-0 flex-1'>
                          <TextField
                            label={t('config.condition.specified.instructionLabel')}
                            placeholder={t('config.condition.specified.instructionPlaceholder')}
                            value={col.instruction}
                            onChange={(event) => {
                              const nextCols = table.columns.map((c, idx) =>
                                idx === colIdx ? { ...c, instruction: event.target.value } : c
                              );
                              updateTable(tableIdx, { columns: nextCols });
                            }}
                            width='full'
                          />
                        </div>
                        <div className='flex items-center justify-end sm:pt-2'>
                          <IconButton
                            size='sm'
                            aria-label={t('config.condition.specified.remove')}
                            onClick={() => {
                              const nextCols = table.columns.filter((_, idx) => idx !== colIdx);
                              updateTable(tableIdx, { columns: nextCols });
                            }}
                          >
                            <Trash2 className='size-4' strokeWidth={1.75} />
                          </IconButton>
                        </div>
                      </div>
                    ))}
                    <div>
                      <Button
                        variant='ghost'
                        size='sm'
                        startIcon={<Plus className='size-3.5' strokeWidth={1.75} />}
                        onClick={() =>
                          updateTable(tableIdx, {
                            columns: [...table.columns, getNewSpecifiedSubtableColumn()],
                          })
                        }
                      >
                        {t('config.condition.specified.addColumn')}
                      </Button>
                    </div>
                  </Stack>
                )}
              </Stack>
            </Card>
          );
        })}
      </Stack>
      <div>
        <Button
          variant='outline'
          size='sm'
          startIcon={<Plus className='size-3.5' strokeWidth={1.75} />}
          onClick={addTable}
        >
          {t('config.condition.specified.addSubtable')}
        </Button>
      </div>
    </Stack>
  );
}

function SpecifiedModeNotice() {
  const fields = useAtomValue(specifiedFieldsAtom);
  const subtables = useAtomValue(specifiedSubtablesAtom);

  const hasValidField = fields.some((item) => item.fieldCode.trim() !== '');
  const hasValidSubtable = subtables.some(
    (table) =>
      table.tableCode.trim() !== '' && table.columns.some((col) => col.fieldCode.trim() !== '')
  );

  if (hasValidField || hasValidSubtable) return null;
  return <Alert tone='warning'>{t('config.condition.specified.emptyWarning')}</Alert>;
}

export default function ExtractionModeSection() {
  const [mode, setMode] = useAtom(executionModeAtom);

  return (
    <FormSection
      title={t('config.form.section.mode')}
      description={t('config.form.description.mode')}
    >
      <Stack gap='md'>
        <div>
          <div className='mb-1.5'>
            <FormDescription>{t('config.condition.executionMode.label')}</FormDescription>
          </div>
          <SegmentedControl<ExecutionMode>
            aria-label={t('config.condition.executionMode.label')}
            value={mode}
            onValueChange={setMode}
            options={[
              { value: 'auto', label: t('config.condition.executionMode.auto') },
              { value: 'specified', label: t('config.condition.executionMode.specified') },
            ]}
          />
        </div>

        <Suspense fallback={<Skeleton width='full' height='lg' />}>
          {mode === 'auto' ? (
            <AutoMappingFields />
          ) : (
            <Stack gap='lg'>
              <SpecifiedModeNotice />
              <SpecifiedFieldsEditor />
              <SpecifiedSubtablesEditor />
            </Stack>
          )}
        </Suspense>
      </Stack>
    </FormSection>
  );
}
