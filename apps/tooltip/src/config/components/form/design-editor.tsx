import data from '@emoji-mart/data';
import i18n from '@emoji-mart/data/i18n/ja.json';
import Picker from '@emoji-mart/react';
import {
  FormDescription,
  FormSection,
  Inline,
  NumberField,
  normalizeHexColor,
  Radio,
  RadioGroup,
  SegmentedControl,
  Stack,
} from '@repo/design-system';
import { useAtom, type WritableAtom } from 'jotai';
import type { SetStateAction } from 'react';
import { TooltipIcon } from '@/lib/components/tooltip-icon';
import { MAX_MAX_WIDTH, MIN_MAX_WIDTH, sanitizeMaxWidth } from '@/lib/plugin';
import {
  ICON_SIZE_SPECS,
  MAX_WIDTH_PRESETS,
  PLACEMENT_OPTIONS,
  TRIGGER_OPTIONS,
} from '@/lib/tooltip-presets';
import type {
  ConditionType,
  IconSize,
  IconType,
  TooltipDesign,
  TooltipTrigger,
} from '@/schema/plugin-config';
import { ColorSettings } from './color-settings';
import { PreviewVisual } from './preview';

type DesignAtom = WritableAtom<TooltipDesign, [SetStateAction<TooltipDesign>], void>;

type Props = {
  designAtom: DesignAtom;
};

const ICON_TYPE_OPTIONS: readonly { value: IconType; label: string }[] = [
  { value: 'info', label: '情報' },
  { value: 'help', label: 'ヘルプ（？）' },
  { value: 'warning', label: '注意' },
  { value: 'error', label: '危険' },
  { value: 'success', label: 'チェック' },
];

const MAX_WIDTH_PRESET_OPTIONS = MAX_WIDTH_PRESETS.map((preset) => ({
  value: String(preset.value),
  label: preset.label,
}));

export function DesignEditor({ designAtom }: Props) {
  const [design, setDesign] = useAtom(designAtom);

  const patchDesign = (patch: Partial<TooltipDesign>) => {
    setDesign((prev) => ({ ...prev, ...patch }));
  };

  const safeIconColor = normalizeHexColor(design.iconColor) ?? 'currentColor';
  const matchedMaxWidthPreset = MAX_WIDTH_PRESETS.find(
    (preset) => preset.value === design.maxWidth
  );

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

      <ColorSettings design={design} onChange={patchDesign} />

      <FormSection
        title='アイコンタイプ'
        description='フィールドに表示されるアイコンのタイプを選択してください。プラグイン既定のアイコン、もしくは任意の絵文字を選択することができます。'
      >
        <Stack gap='md'>
          <Stack gap='xs'>
            <span className='text-xs font-medium text-fg-muted'>表示タイプ</span>
            <SegmentedControl<ConditionType>
              aria-label='表示タイプ'
              value={design.type}
              onValueChange={(type) => patchDesign({ type })}
              options={[
                {
                  value: 'icon',
                  label: 'アイコン',
                  content: (
                    <span className='inline-flex items-center gap-1.5'>
                      <TooltipIcon
                        iconType={design.iconType}
                        iconColor={safeIconColor}
                        iconSize='sm'
                      />
                      <span>アイコン</span>
                    </span>
                  ),
                },
                {
                  value: 'emoji',
                  label: '絵文字',
                  content: (
                    <span className='inline-flex items-center gap-1.5'>
                      <span aria-hidden='true' className='text-sm leading-none'>
                        {design.emoji}
                      </span>
                      <span>絵文字</span>
                    </span>
                  ),
                },
              ]}
            />
          </Stack>

          {design.type === 'icon' ? (
            <Stack gap='xs'>
              <span className='text-xs font-medium text-fg-muted'>アイコンの種類</span>
              <SegmentedControl<IconType>
                aria-label='アイコンの種類'
                value={design.iconType}
                onValueChange={(iconType) => patchDesign({ iconType })}
                options={ICON_TYPE_OPTIONS.map((option) => ({
                  value: option.value,
                  label: option.label,
                  content: (
                    <span className='inline-flex items-center gap-1.5'>
                      <TooltipIcon
                        iconType={option.value}
                        iconColor={safeIconColor}
                        iconSize='sm'
                      />
                      <span>{option.label}</span>
                    </span>
                  ),
                }))}
              />
            </Stack>
          ) : (
            <Stack gap='sm'>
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
              <FormDescription>
                表示される絵文字は、利用しているブラウザによって異なる場合や、絵文字がサポートされていない場合があります。
              </FormDescription>
            </Stack>
          )}
        </Stack>
      </FormSection>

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
              <SegmentedControl
                aria-label='最大幅プリセット'
                value={matchedMaxWidthPreset ? String(matchedMaxWidthPreset.value) : null}
                onValueChange={(next) => patchDesign({ maxWidth: Number(next) })}
                options={MAX_WIDTH_PRESET_OPTIONS}
              />
              <NumberField
                size='sm'
                width='sm'
                label='最大幅'
                allowDecimal={false}
                min={MIN_MAX_WIDTH}
                max={MAX_MAX_WIDTH}
                step={10}
                emptyFallback={sanitizeMaxWidth(design.maxWidth)}
                showStepper
                value={design.maxWidth}
                onValueChange={(maxWidth) => patchDesign({ maxWidth })}
                endAdornment='px'
              />
            </Inline>
          </Stack>
        </Stack>
      </FormSection>
    </Stack>
  );
}
