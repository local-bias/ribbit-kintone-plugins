import styled from '@emotion/styled';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { useAtomValue } from 'jotai';
import type { FCX } from 'react';
import { modeAtom } from '@/config/states/plugin';
import AutoSettingsForm from './form-auto-settings';
import BehaviorForm from './form-behavior';
import HeadingsForm from './form-headings';
import MaxWidthForm from './form-max-width';
import ModeForm from './form-mode';
import TocTitleForm from './form-toc-title';
import TypeForm from './form-type';

const ModeSpecificSection: FCX = () => {
  const mode = useAtomValue(modeAtom);

  if (mode === 'auto') {
    return (
      <PluginFormSection>
        <PluginFormTitle>自動生成設定</PluginFormTitle>
        <PluginFormDescription last>
          フォーム上のどの要素を目次として自動抽出するかを設定します。
        </PluginFormDescription>
        <AutoSettingsForm />
      </PluginFormSection>
    );
  }

  return (
    <PluginFormSection>
      <PluginFormTitle>目次設定</PluginFormTitle>
      <PluginFormDescription>
        目次に表示する見出しを設定します。グループ・ラベル・スペースのいずれかを指定できます。
      </PluginFormDescription>
      <PluginFormDescription last>
        フォームから一括取り込みして、必要な項目だけ調整することもできます。
      </PluginFormDescription>
      <HeadingsForm />
    </PluginFormSection>
  );
};

const FormContainer: FCX = ({ className }) => {
  return (
    <div {...{ className }}>
      <PluginFormSection>
        <PluginFormTitle>表示タイプ</PluginFormTitle>
        <PluginFormDescription last>目次をどのように表示するのかを設定します</PluginFormDescription>
        <TypeForm />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>目次の生成方法</PluginFormTitle>
        <PluginFormDescription last>
          フォームから自動生成するか、見出しを手動で個別に設定するかを選択します。
        </PluginFormDescription>
        <ModeForm />
      </PluginFormSection>
      <ModeSpecificSection />
      <PluginFormSection>
        <PluginFormTitle>動作オプション</PluginFormTitle>
        <PluginFormDescription last>
          グループ開閉や他プラグインでの非表示制御との連携を設定します。
        </PluginFormDescription>
        <BehaviorForm />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>目次のタイトル</PluginFormTitle>
        <PluginFormDescription last>目次のタイトルを設定します。</PluginFormDescription>
        <TocTitleForm />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>目次の幅の最大値</PluginFormTitle>
        <PluginFormDescription>許容する目次の幅の最大値を設定してください。</PluginFormDescription>
        <PluginFormDescription last>
          目次の幅は、設定した最大値を超えないように自動的に調整されます。
        </PluginFormDescription>
        <MaxWidthForm />
      </PluginFormSection>
    </div>
  );
};

const StyledFormContainer = styled(FormContainer)`
  padding: 0 16px;
  > div {
    padding: 8px 8px 8px 16px;
    > h3 {
      font-weight: 500;
      margin-bottom: 16px;
    }
  }
`;

export default StyledFormContainer;
