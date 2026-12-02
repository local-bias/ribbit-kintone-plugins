import {
  Alert,
  Checkbox,
  Chip,
  FormControlLabel,
  FormGroup,
  Skeleton,
  TextField,
} from '@mui/material';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, memo, Suspense } from 'react';
import { appLayoutCatalogAtom } from '@/config/states/kintone';
import { autoDefaultColorAtom, autoTargetsAtom } from '@/config/states/plugin';
import { buildAutoTocHeadingSpecs } from '@/lib/layout';
import { DEFAULT_COLOR } from '@/lib/static';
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
      <Alert severity='warning' sx={{ maxWidth: 640 }}>
        自動生成の対象を少なくとも1つ選択してください。
      </Alert>
    );
  }

  if (specs.length === 0) {
    return (
      <Alert severity='info' sx={{ maxWidth: 640 }}>
        現在のフォームには、選択された種別の見出し候補が見つかりませんでした。
      </Alert>
    );
  }

  return (
    <div className='rounded-md border border-border bg-muted/30 p-4 max-w-[640px]'>
      <div className='text-xs font-medium text-foreground/70 mb-2'>
        現在のフォームから自動生成される目次プレビュー（{specs.length}件）
      </div>
      <ul className='m-0 p-0 list-none flex flex-col gap-1'>
        {specs.map((spec) => (
          <li
            key={spec.id}
            className='flex items-center gap-2 text-sm py-1 border-l-3'
            style={{
              paddingLeft: spec.level === 1 ? '20px' : '10px',
              borderLeftColor: spec.color,
            }}
          >
            <Chip
              label={TARGET_TYPE_BADGE[spec.targetType]}
              size='small'
              variant='outlined'
              sx={{ height: 20, fontSize: '11px' }}
            />
            <span className='truncate'>{spec.label}</span>
          </li>
        ))}
      </ul>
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
    <div className='flex flex-col gap-4 mt-2'>
      <div>
        <div className='text-sm font-medium mb-1'>自動生成の対象にするフォーム要素</div>
        <FormGroup>
          <FormControlLabel
            control={
              <Checkbox checked={autoTargets.groups} onChange={() => toggleTarget('groups')} />
            }
            label='グループフィールド（グループ名を見出しとして自動抽出）'
          />
          <FormControlLabel
            control={
              <Checkbox checked={autoTargets.labels} onChange={() => toggleTarget('labels')} />
            }
            label='ラベルフィールド（ラベル文言を見出しとして自動抽出）'
          />
          <FormControlLabel
            control={
              <Checkbox checked={autoTargets.spaces} onChange={() => toggleTarget('spaces')} />
            }
            label='スペースフィールド（要素IDが設定されたスペースをアンカーとして抽出※中身は上書きしません）'
          />
        </FormGroup>
      </div>

      <div>
        <TextField
          type='color'
          sx={{ width: '180px' }}
          label='ハイライトの色'
          variant='outlined'
          size='small'
          value={defaultColor || DEFAULT_COLOR}
          onChange={(e) => setDefaultColor(e.target.value)}
        />
      </div>

      <Suspense fallback={<Skeleton variant='rounded' width={640} height={120} />}>
        <AutoPreview />
      </Suspense>
    </div>
  );
};

export default memo(AutoSettingsForm);
