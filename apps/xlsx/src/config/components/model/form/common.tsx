import { FormSection, Radio, RadioGroup } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { getCommonPropertyAtom } from '@/config/states/plugin';
import type { MultiplePresetDisplayMode } from '@/schema/plugin-config';

const multiplePresetDisplayModeAtom = getCommonPropertyAtom('multiplePresetDisplayMode');

const CommonSettings: FC = () => {
  const [displayMode, setDisplayMode] = useAtom(multiplePresetDisplayModeAtom);

  return (
    <div className='p-4 sm:p-6'>
      <FormSection
        title='複数プリセットの表示方法'
        description='同じ一覧に対して2つ以上の設定が一致した場合の、一覧ヘッダーへの表示方法を選択します。表示順は左サイドバーの並び順に準拠します。'
      >
        <RadioGroup
          value={displayMode}
          aria-label='複数プリセットの表示方法'
          onValueChange={(value) => setDisplayMode(value as MultiplePresetDisplayMode)}
        >
          <Radio
            value='dropdown'
            label='ドロップダウンメニュー（推奨）'
            description='1つのボタンをクリックしてプリセットを選択します。一覧ヘッダーをすっきり保てます。'
          />
          <Radio
            value='buttons'
            label='ボタンを並べて表示'
            description='一致したプリセットごとにボタンを横並びで表示します。1クリックで即座に出力できます。'
          />
        </RadioGroup>
      </FormSection>
    </div>
  );
};

export default CommonSettings;
