import {
  Alert,
  Badge,
  Card,
  Checkbox,
  ColorField,
  normalizeHexColor,
  Skeleton,
  Stack,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, memo, Suspense } from 'react';
import { appLayoutCatalogAtom } from '@/config/states/kintone';
import { autoDefaultColorAtom, autoTargetsAtom } from '@/config/states/plugin';
import { DEFAULT_COLOR } from '@/lib/constants';
import { buildAutoTocHeadingSpecs } from '@/lib/layout';
import type { HeadingTargetType } from '@/schema/plugin-config';

const TARGET_TYPE_BADGE: Record<HeadingTargetType, string> = {
  group: 'グループ',
  label: 'ラベル',
  space: 'スペース',
};

const AutoPreview: FC = () => {
  const catalog = useAtomValue(appLayoutCatalogAtom);
  const autoTargets = useAtomValue(autoTargetsAtom);
  const defaultColor = useAtomValue(autoDefaultColorAtom);

  const specs = buildAutoTocHeadingSpecs(catalog, autoTargets, defaultColor);

  if (!autoTargets.groups && !autoTargets.labels && !autoTargets.spaces) {
    return (
      <div className='max-w-160'>
        <Alert tone='warning'>自動生成の対象を少なくとも1つ選択してください。</Alert>
      </div>
    );
  }

  if (specs.length === 0) {
    return (
      <div className='max-w-160'>
        <Alert tone='info'>
          現在のフォームには、選択された種別の見出し候補が見つかりませんでした。
        </Alert>
      </div>
    );
  }

  return (
    <div className='max-w-160'>
      <Card padding='sm' subtle>
        <Stack gap='xs'>
          <div className='text-xs font-medium text-fg-muted'>
            現在のフォームから自動生成される目次プレビュー（{specs.length}件）
          </div>
          <ul className='m-0 flex list-none flex-col gap-1 p-0'>
            {specs.map((spec) => {
              const borderColor = normalizeHexColor(spec.color) ?? 'var(--rb-primary)';
              return (
                <li
                  key={spec.id}
                  className={`flex items-center gap-2 border-l-2 py-1 text-sm text-fg ${spec.level === 1 ? 'pl-5' : 'pl-2.5'}`}
                  style={{ borderLeftColor: borderColor }}
                >
                  <Badge tone='neutral'>{TARGET_TYPE_BADGE[spec.targetType]}</Badge>
                  <span className='truncate'>{spec.label}</span>
                </li>
              );
            })}
          </ul>
        </Stack>
      </Card>
    </div>
  );
};

const AutoSettingsForm: FC = () => {
  const [autoTargets, setAutoTargets] = useAtom(autoTargetsAtom);
  const [defaultColor, setDefaultColor] = useAtom(autoDefaultColorAtom);

  const toggleTarget = (key: keyof typeof autoTargets) => {
    setAutoTargets({
      ...autoTargets,
      [key]: !autoTargets[key],
    });
  };

  return (
    <Stack gap='md'>
      <Stack gap='xs'>
        <div className='text-sm font-medium text-fg'>自動生成の対象にするフォーム要素</div>
        <Checkbox
          checked={autoTargets.groups}
          onCheckedChange={() => toggleTarget('groups')}
          label='グループフィールド（グループ名を見出しとして自動抽出）'
        />
        <Checkbox
          checked={autoTargets.labels}
          onCheckedChange={() => toggleTarget('labels')}
          label='ラベルフィールド（ラベル文言を見出しとして自動抽出）'
        />
        <Checkbox
          checked={autoTargets.spaces}
          onCheckedChange={() => toggleTarget('spaces')}
          label='スペースフィールド（要素IDが設定されたスペースをアンカーとして抽出※中身は上書きしません）'
        />
      </Stack>

      <ColorField
        label='ハイライトの色'
        width='sm'
        size='sm'
        value={defaultColor || DEFAULT_COLOR}
        onValueChange={setDefaultColor}
      />

      <Suspense fallback={<Skeleton width='lg' height='lg' />}>
        <AutoPreview />
      </Suspense>
    </Stack>
  );
};

export default memo(AutoSettingsForm);
