import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
  Inline,
  Stack,
} from '@repo/design-system';
import { Check, FileText } from 'lucide-react';
import { useState } from 'react';
import { t } from '@/lib/i18n';
import {
  formatFieldValueForDisplay,
  type OcrApplyPlan,
  type PlannedSubtableChange,
} from '@/lib/ocr/value-normalizer';
import type { PluginCondition } from '@/schema/plugin-config';

type OcrPreviewDialogProps = {
  open: boolean;
  plan: OcrApplyPlan | null;
  condition: PluginCondition;
  applying?: boolean;
  onClose: () => void;
  onConfirm: (selectedFields: Set<string>, selectedTables: Set<string>) => void;
};

function SubtablePreviewRows({ table }: { table: PlannedSubtableChange }) {
  const previewRows = table.extractedRows.slice(0, 5);
  return (
    <div className='mt-2 overflow-x-auto rounded-control border border-border'>
      <table className='w-full border-collapse text-xs'>
        <thead>
          <tr className='border-b border-border bg-surface-subtle text-left text-fg-muted'>
            {table.columns.map((col) => (
              <th key={col.code} className='px-2 py-1.5 font-medium whitespace-nowrap'>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {previewRows.map((row, rowIdx) => {
            const rowKey = `${table.code}-${rowIdx}-${table.columns.map((c) => String(row[c.code] ?? '')).join('|')}`;
            return (
              <tr key={rowKey} className='border-b border-border last:border-b-0'>
                {table.columns.map((col) => {
                  const cell = row[col.code];
                  return (
                    <td key={col.code} className='px-2 py-1.5 text-fg align-top'>
                      {cell !== undefined
                        ? formatFieldValueForDisplay(cell, t('desktop.preview.emptyValue'))
                        : t('desktop.preview.emptyValue')}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      {table.extractedRows.length > previewRows.length && (
        <div className='border-t border-border bg-surface-subtle px-2 py-1 text-2xs text-fg-muted'>
          +{table.extractedRows.length - previewRows.length}
        </div>
      )}
    </div>
  );
}

function PreviewDialogContent({
  plan,
  condition,
  applying,
  onClose,
  onConfirm,
}: {
  plan: OcrApplyPlan;
  condition: PluginCondition;
  applying: boolean;
  onClose: () => void;
  onConfirm: (selectedFields: Set<string>, selectedTables: Set<string>) => void;
}) {
  const [selectedFields, setSelectedFields] = useState<Set<string>>(
    () => new Set(plan.fields.filter((f) => f.defaultSelected).map((f) => f.code))
  );
  const [selectedTables, setSelectedTables] = useState<Set<string>>(
    () => new Set(plan.subtables.filter((st) => st.defaultSelected).map((st) => st.code))
  );

  const totalItems = plan.fields.length + plan.subtables.length;
  const selectedCount = selectedFields.size + selectedTables.size;

  const toggleField = (code: string, checked: boolean) => {
    setSelectedFields((prev) => {
      const next = new Set(prev);
      if (checked) next.add(code);
      else next.delete(code);
      return next;
    });
  };

  const toggleTable = (code: string, checked: boolean) => {
    setSelectedTables((prev) => {
      const next = new Set(prev);
      if (checked) next.add(code);
      else next.delete(code);
      return next;
    });
  };

  const selectAll = () => {
    setSelectedFields(new Set(plan.fields.map((f) => f.code)));
    setSelectedTables(new Set(plan.subtables.map((st) => st.code)));
  };

  const deselectAll = () => {
    setSelectedFields(new Set());
    setSelectedTables(new Set());
  };

  const emptyLabel = t('desktop.preview.emptyValue');
  const subtableModeLabel =
    condition.subtablePolicy === 'append'
      ? t('desktop.preview.subtableAppend')
      : t('desktop.preview.subtableReplace');

  return (
    <>
      <DialogHeader closeLabel={t('desktop.common.close')}>
        <DialogTitle>{t('desktop.preview.title')}</DialogTitle>
        <DialogDescription>{t('desktop.preview.description')}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <Stack gap='md'>
          <Inline gap='sm' align='center' justify='between' wrap>
            <Inline gap='xs' align='center'>
              <FileText className='size-4 text-fg-muted' strokeWidth={1.75} />
              <span className='text-xs text-fg-muted'>
                {t('desktop.preview.file', plan.fileName)}
              </span>
            </Inline>
            {totalItems > 0 && (
              <Inline gap='xs'>
                <Button variant='ghost' size='sm' onClick={selectAll}>
                  {t('desktop.preview.selectAll')}
                </Button>
                <Button variant='ghost' size='sm' onClick={deselectAll}>
                  {t('desktop.preview.deselectAll')}
                </Button>
              </Inline>
            )}
          </Inline>

          {plan.notes && (
            <Alert tone='info' title={t('desktop.preview.notesTitle')}>
              {plan.notes}
            </Alert>
          )}

          {totalItems === 0 ? (
            <Alert tone='warning'>{t('desktop.preview.noExtractable')}</Alert>
          ) : (
            <Stack gap='sm'>
              {plan.fields.map((field) => {
                const checked = selectedFields.has(field.code);
                return (
                  <Card key={field.code} padding='sm'>
                    <div className='flex items-start gap-3'>
                      <div className='pt-0.5'>
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(next) => toggleField(field.code, next)}
                          aria-label={field.label}
                        />
                      </div>
                      <div className='min-w-0 flex-1'>
                        <Inline gap='xs' align='center' wrap>
                          <span className='text-sm font-medium text-fg'>{field.label}</span>
                          <span className='font-mono text-2xs text-fg-subtle'>{field.code}</span>
                          {field.hasExistingValue && (
                            <Badge tone='warning'>{t('desktop.preview.keepExistingBadge')}</Badge>
                          )}
                        </Inline>
                        <div className='mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2'>
                          <div className='rounded-control bg-surface-subtle px-2.5 py-1.5'>
                            <div className='text-2xs text-fg-subtle'>
                              {t('desktop.preview.currentValue')}
                            </div>
                            <div className='mt-0.5 text-xs text-fg-muted break-words whitespace-pre-wrap'>
                              {formatFieldValueForDisplay(field.currentValue, emptyLabel)}
                            </div>
                          </div>
                          <div className='rounded-control border border-primary/30 bg-surface px-2.5 py-1.5'>
                            <div className='text-2xs text-primary'>
                              {t('desktop.preview.extractedValue')}
                            </div>
                            <div className='mt-0.5 text-xs font-medium text-fg break-words whitespace-pre-wrap'>
                              {formatFieldValueForDisplay(field.extractedValue, emptyLabel)}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}

              {plan.subtables.map((table) => {
                const checked = selectedTables.has(table.code);
                return (
                  <Card key={table.code} padding='sm'>
                    <div className='flex items-start gap-3'>
                      <div className='pt-0.5'>
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(next) => toggleTable(table.code, next)}
                          aria-label={table.label}
                        />
                      </div>
                      <div className='min-w-0 flex-1'>
                        <Inline gap='xs' align='center' wrap>
                          <span className='text-sm font-medium text-fg'>{table.label}</span>
                          <span className='font-mono text-2xs text-fg-subtle'>{table.code}</span>
                          <Badge tone='primary'>
                            {t(
                              'desktop.preview.subtableSummary',
                              String(table.extractedRows.length),
                              subtableModeLabel
                            )}
                          </Badge>
                          {table.hasExistingRows && (
                            <Badge tone='warning'>{t('desktop.preview.keepExistingBadge')}</Badge>
                          )}
                        </Inline>
                        <SubtablePreviewRows table={table} />
                      </div>
                    </div>
                  </Card>
                );
              })}
            </Stack>
          )}
        </Stack>
      </DialogBody>
      <DialogFooter>
        <Button variant='outline' onClick={onClose} disabled={applying}>
          {t('desktop.common.cancel')}
        </Button>
        <Button
          variant='primary'
          loading={applying}
          disabled={selectedCount === 0}
          startIcon={<Check className='size-4' strokeWidth={1.75} />}
          onClick={() => onConfirm(selectedFields, selectedTables)}
        >
          {t('desktop.common.apply')}
        </Button>
      </DialogFooter>
    </>
  );
}

export function OcrPreviewDialog({
  open,
  plan,
  condition,
  applying = false,
  onClose,
  onConfirm,
}: OcrPreviewDialogProps) {
  return (
    <DialogRoot open={open && plan !== null} onClose={onClose} dismissible={!applying} size='lg'>
      {plan && (
        <PreviewDialogContent
          key={`${plan.fileName}-${plan.fields.length}-${plan.subtables.length}`}
          plan={plan}
          condition={condition}
          applying={applying}
          onClose={onClose}
          onConfirm={onConfirm}
        />
      )}
    </DialogRoot>
  );
}
