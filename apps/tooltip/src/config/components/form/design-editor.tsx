import data from '@emoji-mart/data';
import i18n from '@emoji-mart/data/i18n/ja.json';
import Picker from '@emoji-mart/react';
import {
  CheckCircleIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  QuestionMarkCircleIcon,
} from '@heroicons/react/24/solid';
import {
  PluginFormDescription,
  PluginFormSection,
  PluginFormTitle,
} from '@konomi-app/kintone-utilities-react';
import {
  Button,
  FormControl,
  FormControlLabel,
  InputAdornment,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import { useAtom, type WritableAtom } from '@repo/jotai';
import { type SetStateAction, useState } from 'react';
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
  TooltipPlacement,
  TooltipTrigger,
} from '@/schema/plugin-config';

type DesignAtom = WritableAtom<TooltipDesign, [SetStateAction<TooltipDesign>], void>;

type Props = {
  designAtom: DesignAtom;
};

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
    <div className='flex items-center gap-2'>
      <TextField
        variant='outlined'
        size='small'
        label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        sx={{ width: 132 }}
      />
      <TextField
        variant='outlined'
        size='small'
        type='color'
        aria-label={`${label}カラーピッカー`}
        value={safePickerValue}
        onChange={(event) => onChange(event.target.value)}
        sx={{ width: 56 }}
      />
    </div>
  );
}

function MaxWidthInput({ value, onChange }: { value: number; onChange: (next: number) => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));

  return (
    <TextField
      size='small'
      type='number'
      label='最大幅'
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
      slotProps={{
        htmlInput: { min: MIN_MAX_WIDTH, max: MAX_MAX_WIDTH, step: 10 },
        input: {
          endAdornment: <InputAdornment position='end'>px</InputAdornment>,
        },
      }}
      sx={{ width: 132 }}
    />
  );
}

export function DesignEditor({ designAtom }: Props) {
  const [design, setDesign] = useAtom(designAtom);

  const patchDesign = (patch: Partial<TooltipDesign>) => {
    setDesign((prev) => ({ ...prev, ...patch }));
  };

  return (
    <div>
      <PluginFormSection>
        <PluginFormTitle>表示トリガー（PC版）</PluginFormTitle>
        <PluginFormDescription last>
          PC版でツールチップを開く操作方法を選択してください。モバイル版は常にタップで開閉します。
        </PluginFormDescription>
        <FormControl component='fieldset'>
          <RadioGroup
            value={design.trigger}
            onChange={(event) => patchDesign({ trigger: event.target.value as TooltipTrigger })}
          >
            {TRIGGER_OPTIONS.map((option) => (
              <FormControlLabel
                key={option.value}
                value={option.value}
                control={<Radio size='small' />}
                label={
                  <div className='py-1'>
                    <div className='text-sm font-medium text-gray-800'>{option.label}</div>
                    <div className='text-xs text-gray-500'>{option.description}</div>
                  </div>
                }
              />
            ))}
          </RadioGroup>
        </FormControl>
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>配色プリセット</PluginFormTitle>
        <PluginFormDescription last>
          プリセットをクリックすると、背景色・テキストの色・アイコンの色をまとめて設定できます。
        </PluginFormDescription>
        <div className='flex flex-wrap gap-2'>
          {TOOLTIP_COLOR_PRESETS.map((preset) => {
            const isSelected =
              design.backgroundColor.toLowerCase() === preset.backgroundColor.toLowerCase() &&
              design.foregroundColor.toLowerCase() === preset.foregroundColor.toLowerCase() &&
              design.iconColor.toLowerCase() === preset.iconColor.toLowerCase();

            return (
              <Button
                key={preset.id}
                size='small'
                variant={isSelected ? 'contained' : 'outlined'}
                color={isSelected ? 'primary' : 'inherit'}
                onClick={() =>
                  patchDesign({
                    backgroundColor: preset.backgroundColor,
                    foregroundColor: preset.foregroundColor,
                    iconColor: preset.iconColor,
                  })
                }
                sx={{
                  textTransform: 'none',
                  borderColor: isSelected ? undefined : '#d1d5db',
                  gap: 1,
                }}
              >
                <span
                  className='inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold border border-black/15'
                  style={{
                    backgroundColor: preset.backgroundColor,
                    color: preset.foregroundColor,
                  }}
                >
                  A
                </span>
                <span>{preset.label}</span>
              </Button>
            );
          })}
        </div>
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>アイコンタイプ</PluginFormTitle>
        <PluginFormDescription>
          フィールドに表示されるアイコンのタイプを選択してください。
        </PluginFormDescription>
        <PluginFormDescription last>
          プラグイン既定のアイコン、もしくは任意の絵文字を選択することができます。
        </PluginFormDescription>
        <div className='flex flex-wrap items-start gap-4'>
          <TextField
            variant='outlined'
            color='primary'
            select
            size='small'
            label='表示タイプ'
            value={design.type}
            onChange={(event) => patchDesign({ type: event.target.value as ConditionType })}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value='icon'>アイコン</MenuItem>
            <MenuItem value='emoji'>絵文字</MenuItem>
          </TextField>

          {design.type === 'icon' && (
            <TextField
              variant='outlined'
              color='primary'
              select
              size='small'
              label='アイコンの種類'
              value={design.iconType}
              onChange={(event) => patchDesign({ iconType: event.target.value as IconType })}
              sx={{ minWidth: 180 }}
            >
              <MenuItem value='info'>
                <div className='flex items-center gap-3'>
                  <InformationCircleIcon className='w-5 h-5' fill={design.iconColor} />
                  情報
                </div>
              </MenuItem>
              <MenuItem value='help'>
                <div className='flex items-center gap-3'>
                  <QuestionMarkCircleIcon className='w-5 h-5' fill={design.iconColor} />
                  ヘルプ（？）
                </div>
              </MenuItem>
              <MenuItem value='warning'>
                <div className='flex items-center gap-3'>
                  <ExclamationCircleIcon className='w-5 h-5' fill={design.iconColor} />
                  注意
                </div>
              </MenuItem>
              <MenuItem value='error'>
                <div className='flex items-center gap-3'>
                  <ExclamationTriangleIcon className='w-5 h-5' fill={design.iconColor} />
                  危険
                </div>
              </MenuItem>
              <MenuItem value='success'>
                <div className='flex items-center gap-3'>
                  <CheckCircleIcon className='w-5 h-5' fill={design.iconColor} />
                  チェック
                </div>
              </MenuItem>
            </TextField>
          )}
        </div>
      </PluginFormSection>

      {design.type === 'icon' ? (
        <PluginFormSection>
          <PluginFormTitle>アイコンの色</PluginFormTitle>
          <PluginFormDescription last>
            アイコンの色を指定してください。色は16進数のカラーコードで指定することもできます。
          </PluginFormDescription>
          <ColorInput
            label='アイコンの色'
            value={design.iconColor}
            onChange={(iconColor) => patchDesign({ iconColor })}
          />
        </PluginFormSection>
      ) : (
        <PluginFormSection>
          <PluginFormTitle>表示する絵文字</PluginFormTitle>
          <PluginFormDescription>表示する絵文字を選択してください。</PluginFormDescription>
          <PluginFormDescription last>
            表示される絵文字は、利用しているブラウザによって異なる場合や、絵文字がサポートされていない場合があります。
          </PluginFormDescription>
          <div className='flex flex-wrap gap-8'>
            <div>
              <div className='text-sm mb-1'>選択中の絵文字</div>
              <div className='grid place-items-center text-2xl p-4 border border-solid border-gray-300 rounded'>
                {design.emoji}
              </div>
            </div>
            <Picker
              data={data}
              onEmojiSelect={({ native }: { native: string }) => patchDesign({ emoji: native })}
              i18n={i18n}
            />
          </div>
        </PluginFormSection>
      )}

      <PluginFormSection>
        <PluginFormTitle>アイコンのサイズ</PluginFormTitle>
        <PluginFormDescription last>
          一覧画面やテーブル内の狭い列では「小」を選ぶとラベルが見切れにくくなります。
        </PluginFormDescription>
        <ToggleButtonGroup
          exclusive
          size='small'
          color='primary'
          value={design.iconSize}
          onChange={(_, next: IconSize | null) => {
            if (next) {
              patchDesign({ iconSize: next });
            }
          }}
        >
          {(['sm', 'md', 'lg'] as const).map((size) => (
            <ToggleButton key={size} value={size}>
              {ICON_SIZE_SPECS[size].label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>ツールチップの色</PluginFormTitle>
        <PluginFormDescription last>
          ツールチップ本体の背景色とテキストの色を設定してください。
        </PluginFormDescription>
        <div className='flex flex-wrap gap-6'>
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
        </div>
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>表示位置と最大幅</PluginFormTitle>
        <PluginFormDescription last>
          ツールチップの表示方向と最大幅を調整できます。画面端では自動的に収まる位置へ調整されます。
        </PluginFormDescription>
        <div className='flex flex-col gap-4'>
          <div>
            <div className='text-xs text-gray-500 mb-1.5'>表示位置</div>
            <ToggleButtonGroup
              exclusive
              size='small'
              color='primary'
              value={design.placement}
              onChange={(_, next: TooltipPlacement | null) => {
                if (next) {
                  patchDesign({ placement: next });
                }
              }}
            >
              {PLACEMENT_OPTIONS.map((option) => (
                <ToggleButton key={option.value} value={option.value}>
                  {option.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </div>

          <div>
            <div className='text-xs text-gray-500 mb-1.5'>最大幅</div>
            <div className='flex flex-wrap items-center gap-3'>
              <div className='flex gap-2'>
                {MAX_WIDTH_PRESETS.map((preset) => (
                  <Button
                    key={preset.value}
                    size='small'
                    variant={design.maxWidth === preset.value ? 'contained' : 'outlined'}
                    color={design.maxWidth === preset.value ? 'primary' : 'inherit'}
                    onClick={() => patchDesign({ maxWidth: preset.value })}
                    sx={{
                      textTransform: 'none',
                      borderColor: design.maxWidth === preset.value ? undefined : '#d1d5db',
                    }}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
              <MaxWidthInput
                value={design.maxWidth}
                onChange={(maxWidth) => patchDesign({ maxWidth })}
              />
            </div>
          </div>
        </div>
      </PluginFormSection>
    </div>
  );
}
