import styled from '@emotion/styled';
import {
  PluginFormDescription,
  PluginFormSection,
  PluginFormTitle,
} from '@konomi-app/kintone-utilities-react';
import { FormControlLabel, Radio, RadioGroup } from '@mui/material';
import { useAtomValue, useSetAtom } from '@repo/jotai';
import type { FC } from 'react';
import { getCommonPropertyAtom } from '@/config/states/plugin';
import type { MultiplePresetDisplayMode } from '@/schema/plugin-config';

const multiplePresetDisplayModeAtom = getCommonPropertyAtom('multiplePresetDisplayMode');

const CommonSettings: FC<{ className?: string }> = ({ className }) => {
  const displayMode = useAtomValue(multiplePresetDisplayModeAtom);
  const setDisplayMode = useSetAtom(multiplePresetDisplayModeAtom);

  return (
    <div {...{ className }}>
      <PluginFormSection>
        <PluginFormTitle>複数プリセットの表示方法</PluginFormTitle>
        <PluginFormDescription last>
          同じ一覧に対して2つ以上の設定が一致した場合の、一覧ヘッダーへの表示方法を選択します。表示順は左サイドバーの並び順に準拠します。
        </PluginFormDescription>
        <RadioGroup
          value={displayMode}
          onChange={(_, value) => setDisplayMode(value as MultiplePresetDisplayMode)}
          className='radio-group'
        >
          <FormControlLabel
            value='dropdown'
            control={<Radio color='primary' />}
            label={
              <div className='radio-option'>
                <div className='radio-option-title'>ドロップダウンメニュー（推奨）</div>
                <div className='radio-option-desc'>
                  1つのボタンをクリックしてプリセットを選択します。一覧ヘッダーをすっきり保てます。
                </div>
              </div>
            }
          />
          <FormControlLabel
            value='buttons'
            control={<Radio color='primary' />}
            label={
              <div className='radio-option'>
                <div className='radio-option-title'>ボタンを並べて表示</div>
                <div className='radio-option-desc'>
                  一致したプリセットごとにボタンを横並びで表示します。1クリックで即座に出力できます。
                </div>
              </div>
            }
          />
        </RadioGroup>
      </PluginFormSection>
    </div>
  );
};

const StyledCommonSettings = styled(CommonSettings)`
  padding: 0 16px;
  > div {
    padding: 8px 8px 8px 16px;
    > h3 {
      font-weight: 500;
      margin-bottom: 16px;
    }
  }
  .radio-group {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 8px;
  }
  .radio-option {
    padding: 4px 0;
  }
  .radio-option-title {
    font-size: 14px;
    font-weight: 500;
  }
  .radio-option-desc {
    font-size: 12px;
    color: #6b7280;
    margin-top: 2px;
  }
`;

export default StyledCommonSettings;
