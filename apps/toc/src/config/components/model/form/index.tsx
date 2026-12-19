import { FormSection, Stack } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import type { FC } from 'react';
import { modeAtom } from '@/config/states/plugin';
import AutoSettingsForm from './form-auto-settings';
import BehaviorForm from './form-behavior';
import HeadingsForm from './form-headings';
import MaxWidthForm from './form-max-width';
import ModeForm from './form-mode';
import TocTitleForm from './form-toc-title';
import TypeForm from './form-type';

const ModeSpecificSection: FC = () => {
  const mode = useAtomValue(modeAtom);

  if (mode === 'auto') {
    return (
      <FormSection
        title='自動生成設定'
        description='フォーム上のどの要素を目次として自動抽出するかを設定します。'
      >
        <AutoSettingsForm />
      </FormSection>
    );
  }

  return (
    <FormSection
      title='目次設定'
      description={
        <>
          目次に表示する見出しを設定します。グループ・ラベル・スペースのいずれかを指定できます。
          <br />
          フォームから一括取り込みして、必要な項目だけ調整することもできます。
        </>
      }
    >
      <HeadingsForm />
    </FormSection>
  );
};

const FormContainer: FC = () => {
  return (
    <Stack gap='lg'>
      <FormSection title='表示タイプ' description='目次をどのように表示するのかを設定します。'>
        <TypeForm />
      </FormSection>
      <FormSection
        title='目次の生成方法'
        description='フォームから自動生成するか、見出しを手動で個別に設定するかを選択します。'
      >
        <ModeForm />
      </FormSection>
      <ModeSpecificSection />
      <FormSection
        title='動作オプション'
        description='グループ開閉や他プラグインでの非表示制御との連携を設定します。'
      >
        <BehaviorForm />
      </FormSection>
      <FormSection title='目次のタイトル' description='目次のタイトルを設定します。'>
        <TocTitleForm />
      </FormSection>
      <FormSection
        title='目次の幅の最大値'
        description={
          <>
            許容する目次の幅の最大値を設定してください。
            <br />
            目次の幅は、設定した最大値を超えないように自動的に調整されます。
          </>
        }
      >
        <MaxWidthForm />
      </FormSection>
    </Stack>
  );
};

export default FormContainer;
