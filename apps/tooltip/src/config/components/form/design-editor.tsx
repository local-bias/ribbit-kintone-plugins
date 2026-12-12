import data from '@emoji-mart/data';
import i18n from '@emoji-mart/data/i18n/ja.json';
import Picker from '@emoji-mart/react';
import {
  Button,
  FormSection,
  Inline,
  Radio,
  RadioGroup,
  SegmentedControl,
  SelectField,
  Stack,
  TextField,
} from '@repo/design-system';
import { useAtom, type WritableAtom } from 'jotai';
import { type SetStateAction, useState } from 'react';
import { TooltipIcon } from '@/lib/components/tooltip-icon';
import { MAX_MAX_WIDTH, MIN_MAX_WIDTH, sanitizeMaxWidth } from '@/lib/plugin';
import {
  ICON_SIZE_SPECS,
  MAX_WIDTH_PRESETS,
  PLACEMENT_OPTIONS,
  TOOLTIP_COLOR_PRESETS,
  TRIGGER_OPTIONS,
} from '@/lib/tooltip-presets';
import type {
  ConditionType,
  IconSize,
  IconType,
  TooltipDesign,
  TooltipTrigger,
} from '@/schema/plugin-config';
import { PreviewVisual } from './preview';

type DesignAtom = WritableAtom<TooltipDesign, [SetStateAction<TooltipDesign>], void>;

type Props = {
  designAtom: DesignAtom;
};

const DISPLAY_TYPE_OPTIONS: readonly { value: ConditionType; label: string }[] = [
  { value: 'icon', label: 'アイコン' },
  { value: 'emoji', label: '絵文字' },
];

const ICON_TYPE_OPTIONS: readonly { value: IconType; label: string }[] = [
  { value: 'info', label: '情報' },
  { value: 'help', label: 'ヘルプ（？）' },
  { value: 'warning', label: '注意' },
  { value: 'error', label: '危険' },
  { value: 'success', label: 'チェック' },
];

function toColorPickerHex(value: string): string {
  const trimmed = value.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^#[0-9a-f]{8}$/i.test(trimmed)) {
    return trimmed.slice(0, 7);
  }
  if (/^#[0-9a-f]{3,4}$/i.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return '#4b5563';
}

function ColorInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const safePickerValue = toColorPickerHex(value);

  return (
    <Inline gap='xs' align='center' wrap={false}>
      <TextField
        size='sm'
        width='xs'
        label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <input
        type='color'
        aria-label={`${label}カラーピッカー`}
        value={safePickerValue}
        onChange={(event) => onChange(event.target.value)}
        className='h-(--rb-input-h-sm) w-11 shrink-0 cursor-pointer rounded-control border border-border bg-surface p-1 transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:shadow-focus'
      />
    </Inline>
  );
}

function MaxWidthInput({ value, onChange }: { value: number; onChange: (next: number) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));

  return (
    <TextField
      size='sm'
      width='xs'
      type='number'
      label='最大幅'
      tabularNums
      min={MIN_MAX_WIDTH}
      max={MAX_MAX_WIDTH}
      step={10}
      value={isEditing ? draft : String(value)}
      onFocus={() => {
        setDraft(String(value));
        setIsEditing(true);
      }}
      onChange={(event) => {
        const nextDraft = event.target.value;
        setDraft(nextDraft);
        if (nextDraft.trim() === '') {
          return;
        }
        const parsed = Number(nextDraft);
        if (Number.isFinite(parsed) && parsed >= MIN_MAX_WIDTH && parsed <= MAX_MAX_WIDTH) {
          onChange(Math.round(parsed));
        }
      }}
      onBlur={() => {
        const committed = draft.trim() === '' ? sanitizeMaxWidth(value) : sanitizeMaxWidth(draft);
        onChange(committed);
        setDraft(String(committed));
        setIsEditing(false);
      }}
      endAdornment={<span className='pr-2 text-xs text-fg-muted'>px</span>}
    />
  );
}

export function DesignEditor({ designAtom }: Props) {
  const [design, setDesign] = useAtom(designAtom);

  const patchDesign = (patch: Partial<TooltipDesign>) => {
    setDesign((prev) => ({ ...prev, ...patch }));
  };

  return (
    <Stack gap='lg'>
      <FormSection
        title='表示トリガー（PC版）'
        description='PC版でツールチップを開く操作方法を選択してください。モバイル版は常にタップで開閉します。'
      >
        <RadioGroup
          value={design.trigger}
          onValueChange={(value) => patchDesign({ trigger: value as TooltipTrigger })}
          aria-label='表示トリガー（PC版）'
        >
          {TRIGGER_OPTIONS.map((option) => (
            <Radio
              key={option.value}
              value={option.value}
              label={option.label}
              description={option.description}
            />
          ))}
        </RadioGroup>
      </FormSection>

      <FormSection
        title='配色プリセット'
        description='プリセットをクリックすると、背景色・テキストの色・アイコンの色をまとめて設定できます。'
      >
        <Inline gap='xs'>
          {TOOLTIP_COLOR_PRESETS.map((preset) => {
            const isSelected =
              design.backgroundColor.toLowerCase() === preset.backgroundColor.toLowerCase() &&
              design.foregroundColor.toLowerCase() === preset.foregroundColor.toLowerCase() &&
              design.iconColor.toLowerCase() === preset.iconColor.toLowerCase();

            return (
              <Button
                key={preset.id}
                size='sm'
                variant={isSelected ? 'primary' : 'outline'}
                aria-pressed={isSelected}
                startIcon={
                  <span
                    className='inline-flex size-5 items-center justify-center rounded-pill border border-border text-2xs font-bold leading-none'
                    style={{
                      backgroundColor: preset.backgroundColor,
                      color: preset.foregroundColor,
                    }}
                  >
                    A
                  </span>
                }
                onClick={() =>
                  patchDesign({
                    backgroundColor: preset.backgroundColor,
                    foregroundColor: preset.foregroundColor,
                    iconColor: preset.iconColor,
                  })
                }
              >
                {preset.label}
              </Button>
            );
          })}
        </Inline>
      </FormSection>

      <FormSection
        title='アイコンタイプ'
        description='フィールドに表示されるアイコンのタイプを選択してください。プラグイン既定のアイコン、もしくは任意の絵文字を選択することができます。'
      >
        <Stack gap='md'>
          <SelectField
            label='表示タイプ'
            width='sm'
            value={design.type}
            options={DISPLAY_TYPE_OPTIONS}
            onChange={(event) => patchDesign({ type: event.target.value as ConditionType })}
          />

          {design.type === 'icon' && (
            <Stack gap='xs'>
              <span className='text-xs font-medium text-fg-muted'>アイコンの種類</span>
              <Inline gap='xs'>
                {ICON_TYPE_OPTIONS.map((option) => {
                  const isSelected = design.iconType === option.value;
                  return (
                    <Button
                      key={option.value}
                      size='sm'
                      variant={isSelected ? 'primary-outline' : 'outline'}
                      aria-pressed={isSelected}
                      startIcon={
                        <TooltipIcon
                          iconType={option.value}
                          iconColor={design.iconColor}
                          iconSize='sm'
                        />
                      }
                      onClick={() => patchDesign({ iconType: option.value })}
                    >
                      {option.label}
                    </Button>
                  );
                })}
              </Inline>
            </Stack>
          )}
        </Stack>
      </FormSection>

      {design.type === 'icon' ? (
        <FormSection
          title='アイコンの色'
          description='アイコンの色を指定してください。色は16進数のカラーコードで指定することもできます。'
        >
          <ColorInput
            label='アイコンの色'
            value={design.iconColor}
            onChange={(iconColor) => patchDesign({ iconColor })}
          />
        </FormSection>
      ) : (
        <FormSection
          title='表示する絵文字'
          description='表示する絵文字を選択してください。表示される絵文字は、利用しているブラウザによって異なる場合や、絵文字がサポートされていない場合があります。'
        >
          <Inline gap='lg' align='start'>
            <Stack gap='xs'>
              <span className='text-xs font-medium text-fg-muted'>選択中の絵文字</span>
              <div className='grid size-16 place-items-center rounded-control border border-border bg-bg-subtle text-lg'>
                {design.emoji}
              </div>
            </Stack>
            <Picker
              data={data}
              onEmojiSelect={({ native }: { native: string }) => patchDesign({ emoji: native })}
              i18n={i18n}
            />
          </Inline>
        </FormSection>
      )}

      <FormSection
        title='アイコンのサイズ'
        description='一覧画面やテーブル内の狭い列では「小」を選ぶとラベルが見切れにくくなります。'
      >
        <SegmentedControl
          aria-label='アイコンのサイズ'
          value={design.iconSize}
          onValueChange={(iconSize) => patchDesign({ iconSize })}
          options={(['sm', 'md', 'lg'] as const satisfies readonly IconSize[]).map((size) => {
            const spec = ICON_SIZE_SPECS[size];
            const px = design.type === 'emoji' ? spec.emojiPx : spec.iconPx;
            const label = `${spec.label} ${px}px`;
            return {
              value: size,
              label,
              content: (
                <span className='flex flex-col items-center gap-1 py-1 tabular-nums'>
                  <span className='grid h-8 place-items-center'>
                    <PreviewVisual design={{ ...design, iconSize: size }} />
                  </span>
                  {label}
                </span>
              ),
            };
          })}
        />
      </FormSection>

      <FormSection
        title='ツールチップの色'
        description='ツールチップ本体の背景色とテキストの色を設定してください。'
      >
        <Inline gap='lg' align='center'>
          <ColorInput
            label='背景色'
            value={design.backgroundColor}
            onChange={(backgroundColor) => patchDesign({ backgroundColor })}
          />
          <ColorInput
            label='テキストの色'
            value={design.foregroundColor}
            onChange={(foregroundColor) => patchDesign({ foregroundColor })}
          />
        </Inline>
      </FormSection>

      <FormSection
        title='表示位置と最大幅'
        description='ツールチップの表示方向と最大幅を調整できます。画面端では自動的に収まる位置へ調整されます。'
      >
        <Stack gap='md'>
          <Stack gap='xs'>
            <span className='text-xs font-medium text-fg-muted'>表示位置</span>
            <SegmentedControl
              aria-label='表示位置'
              value={design.placement}
              onValueChange={(placement) => patchDesign({ placement })}
              options={PLACEMENT_OPTIONS}
            />
          </Stack>

          <Stack gap='xs'>
            <span className='text-xs font-medium text-fg-muted'>最大幅</span>
            <Inline gap='sm' align='center'>
              <Inline gap='xs'>
                {MAX_WIDTH_PRESETS.map((preset) => {
                  const isSelected = design.maxWidth === preset.value;
                  return (
                    <Button
                      key={preset.value}
                      size='sm'
                      variant={isSelected ? 'primary' : 'outline'}
                      aria-pressed={isSelected}
                      onClick={() => patchDesign({ maxWidth: preset.value })}
                    >
                      {preset.label}
                    </Button>
                  );
                })}
              </Inline>
              <MaxWidthInput
                value={design.maxWidth}
                onChange={(maxWidth) => patchDesign({ maxWidth })}
              />
            </Inline>
          </Stack>
        </Stack>
      </FormSection>
    </Stack>
  );
}
