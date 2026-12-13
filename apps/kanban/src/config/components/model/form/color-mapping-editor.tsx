import {
  Button,
  Card,
  ColorField,
  IconButton,
  Inline,
  Stack,
  Switch,
  TextField,
} from '@repo/design-system';
import { produce } from 'immer';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { type FC, useMemo } from 'react';
import { COLOR_PALETTE } from '@/lib/constants';
import { t } from '@/lib/i18n';
import type { ColumnColor } from '@/schema/plugin-config';

interface ColorMappingEditorProps {
  entries: readonly ColumnColor[];
  onChange: (next: ColumnColor[]) => void;
  defaultColor: string;
  enableLabel: string;
  valueLabel: string;
  colorLabel: string;
  addLabel: string;
  removeLabel: string;
  /** 選択中フィールドの既知の選択肢（ドロップダウン・ラジオ等） */
  suggestedValues?: readonly string[];
}

export const ColorMappingEditor: FC<ColorMappingEditorProps> = ({
  entries,
  onChange,
  defaultColor,
  enableLabel,
  valueLabel,
  colorLabel,
  addLabel,
  removeLabel,
  suggestedValues = [],
}) => {
  const enabled = entries.length > 0;

  const unusedSuggestions = useMemo(() => {
    const existing = new Set(entries.map((entry) => entry.value));
    return suggestedValues.filter((val) => val && !existing.has(val));
  }, [entries, suggestedValues]);

  const pickNextColor = (index: number): string =>
    COLOR_PALETTE[index % COLOR_PALETTE.length] ?? defaultColor;

  const handleToggle = (checked: boolean) => {
    if (!checked) {
      onChange([]);
      return;
    }
    if (suggestedValues.length > 0) {
      onChange(
        suggestedValues.map((value, idx) => ({
          value,
          color: pickNextColor(idx),
        }))
      );
      return;
    }
    onChange([{ value: '', color: defaultColor }]);
  };

  const handleAdd = () => {
    onChange(
      produce([...entries], (draft) => {
        draft.push({ value: '', color: pickNextColor(draft.length) });
      })
    );
  };

  const handleAddSuggestion = (value: string) => {
    onChange(
      produce([...entries], (draft) => {
        draft.push({ value, color: pickNextColor(draft.length) });
      })
    );
  };

  const handleFillAllSuggestions = () => {
    onChange(
      produce([...entries], (draft) => {
        // 空行だけが入っている場合は差し替えて無駄な空行を残さない
        const base = draft.length === 1 && draft[0]?.value === '' ? [] : draft;
        const nextList = [...base];
        for (const value of unusedSuggestions) {
          nextList.push({ value, color: pickNextColor(nextList.length) });
        }
        return nextList;
      })
    );
  };

  const handleUpdateValue = (index: number, value: string) => {
    onChange(
      produce([...entries], (draft) => {
        const current = draft[index];
        if (current) {
          draft[index] = { ...current, value };
        }
      })
    );
  };

  const handleUpdateColor = (index: number, color: string) => {
    onChange(
      produce([...entries], (draft) => {
        const current = draft[index];
        if (current) {
          draft[index] = { ...current, color };
        }
      })
    );
  };

  const handleRemove = (index: number) => {
    onChange(
      produce([...entries], (draft) => {
        draft.splice(index, 1);
      })
    );
  };

  return (
    <Stack gap='sm'>
      <Switch checked={enabled} onCheckedChange={handleToggle} label={enableLabel} />

      {enabled && (
        <Card padding='sm' subtle>
          <Stack gap='sm'>
            {entries.map((entry, index) => (
              <div
                key={index}
                className='grid grid-cols-1 items-start gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto_auto]'
              >
                <TextField
                  size='sm'
                  label={valueLabel}
                  value={entry.value}
                  onChange={(event) => handleUpdateValue(index, event.currentTarget.value)}
                />
                <ColorField
                  size='sm'
                  width='sm'
                  label={colorLabel}
                  value={entry.color}
                  invalidMessage={t('config.colors.invalidColor')}
                  onValueChange={(color) => handleUpdateColor(index, color)}
                />
                <div className='flex h-(--rb-input-h-sm) items-center'>
                  <IconButton
                    size='sm'
                    tone='destructive'
                    aria-label={removeLabel}
                    title={removeLabel}
                    onClick={() => handleRemove(index)}
                  >
                    <Trash2 className='size-4' strokeWidth={1.75} />
                  </IconButton>
                </div>
              </div>
            ))}

            {unusedSuggestions.length > 0 && (
              <div className='border-t border-hairline pt-3'>
                <Stack gap='xs'>
                  <span className='text-xs font-medium text-fg-muted'>
                    {t('config.colors.suggestionsLabel')}
                  </span>
                  <Inline gap='xs'>
                    {unusedSuggestions.map((value) => (
                      <Button
                        key={value}
                        variant='outline'
                        size='sm'
                        startIcon={<Plus className='size-3.5' strokeWidth={1.75} />}
                        onClick={() => handleAddSuggestion(value)}
                      >
                        {value}
                      </Button>
                    ))}
                  </Inline>
                </Stack>
              </div>
            )}

            <Inline gap='xs'>
              <Button
                variant='outline'
                size='sm'
                startIcon={<Plus className='size-3.5' strokeWidth={1.75} />}
                onClick={handleAdd}
              >
                {addLabel.replace(/^[+＋]\s*/, '')}
              </Button>
              {unusedSuggestions.length > 1 && (
                <Button
                  variant='primary-outline'
                  size='sm'
                  startIcon={<Sparkles className='size-3.5' strokeWidth={1.75} />}
                  onClick={handleFillAllSuggestions}
                >
                  {t('config.colors.fillFromOptions')}
                </Button>
              )}
            </Inline>
          </Stack>
        </Card>
      )}
    </Stack>
  );
};
