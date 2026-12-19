import { Alert, Checkbox, Inline, Stack } from '@repo/design-system';
import { useAtom } from 'jotai';
import { targetScreensAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { TargetScreen } from '@/schema/plugin-config';

const SCREEN_OPTIONS = [
  { value: 'create', labelKey: 'config.condition.screens.create' },
  { value: 'edit', labelKey: 'config.condition.screens.edit' },
  { value: 'detail', labelKey: 'config.condition.screens.detail' },
] as const satisfies { value: TargetScreen; labelKey: Parameters<typeof t>[0] }[];

/** タブを表示する画面を選択します */
export function ScreensSelect() {
  const [targetScreens, setTargetScreens] = useAtom(targetScreensAtom);

  const toggle = (value: TargetScreen, checked: boolean) => {
    setTargetScreens((prev) =>
      checked
        ? prev.includes(value)
          ? prev
          : [...prev, value]
        : prev.filter((screen) => screen !== value)
    );
  };

  return (
    <Stack gap='sm'>
      <Inline gap='md' wrap>
        {SCREEN_OPTIONS.map((option) => (
          <Checkbox
            key={option.value}
            label={t(option.labelKey)}
            checked={targetScreens.includes(option.value)}
            onCheckedChange={(checked) => toggle(option.value, checked)}
          />
        ))}
      </Inline>
      {targetScreens.length === 0 && (
        <div className='w-fit'>
          <Alert tone='warning' compact>
            {t('config.condition.screens.empty')}
          </Alert>
        </div>
      )}
    </Stack>
  );
}
