import { CollapsibleCard, FormSection, Stack, Switch, TextareaField } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import type { FC } from 'react';
import {
  commonSettingsShownAtom,
  disableVanillaFileFieldAtom,
  dropzoneDescriptionAtom,
} from '@/config/states/plugin';
import CommonSettings from './common';
import DeleteButton from './condition-delete-button';
import FileFieldCodeForm from './form-field-code';
import TargetEventsForm from './form-target-events';
import ImageFormatSelectForm from './image-format-select';
import TargetSpaceIdForm from './space-select';

const DropzoneDescriptionField: FC = () => {
  const [value, setValue] = useAtom(dropzoneDescriptionAtom);
  return (
    <TextareaField
      label='ドラッグアンドドロップエリアの文章'
      value={value}
      onChange={(e) => setValue(e.target.value)}
      width='full'
    />
  );
};

const DisableVanillaFileFieldSwitch: FC = () => {
  const [checked, setChecked] = useAtom(disableVanillaFileFieldAtom);
  return (
    <Switch
      checked={Boolean(checked)}
      onCheckedChange={setChecked}
      label='標準のアップロードフィールドを無効にする'
    />
  );
};

const FormContent: FC = () => {
  return (
    <Stack gap='lg'>
      <FormSection
        title='アップロード先のファイルフィールド'
        description='変換した画像ファイルを保存するファイルフィールドを指定します。'
      >
        <FileFieldCodeForm />
      </FormSection>
      <FormSection
        title='対象スペースフィールド'
        description='専用の変換・アップロードを行うフォームを設置するスペースのスペースIDを指定します。'
      >
        <TargetSpaceIdForm />
      </FormSection>
      <FormSection
        title='変換する画像フォーマット'
        description='アップロードされた画像を変換するフォーマットを指定します。'
      >
        <ImageFormatSelectForm />
      </FormSection>
      <CollapsibleCard title='詳細設定'>
        <Stack gap='lg'>
          <FormSection
            title='対象画面'
            description={
              <>
                専用のアップロード機能を有効にする画面を選択します。
                <br />
                チェックを外した画面では、専用のアップロード機能は無効となります。(通常のアップロード機能には影響しません)
              </>
            }
          >
            <TargetEventsForm />
          </FormSection>
          <FormSection
            title='ドラッグアンドドロップエリアの文章'
            description='プラグインを有効にした際に表示される、ドラッグアンドドロップエリア内の説明文を指定します。'
          >
            <DropzoneDescriptionField />
          </FormSection>
          <FormSection
            title='標準のアップロードフィールドの無効化'
            description={
              <>
                標準のファイルフィールドを使ったファイルアップロードの有効/無効を切り替えます。
                <br />
                この設定を有効にすると、ユーザーはこのプラグインを通してのみ画像をアップロードできるようになります。
                <br />
                変換を強制できる他、画像ファイル以外をアップロードできないようにすることができます。
                <br />
                「対象画面」で指定した画面にのみ適用されます。
              </>
            }
          >
            <DisableVanillaFileFieldSwitch />
          </FormSection>
        </Stack>
      </CollapsibleCard>
      <DeleteButton />
    </Stack>
  );
};

const FormContainer: FC = () => {
  const commonSettingsShown = useAtomValue(commonSettingsShownAtom);
  return commonSettingsShown ? <CommonSettings /> : <FormContent />;
};

export default FormContainer;
