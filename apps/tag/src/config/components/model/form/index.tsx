import { FormSection, Stack } from '@repo/design-system';
import type { FC } from 'react';
import DeleteButton from './condition-delete-button';
import ConfigFieldForm from './form-config-field';
import HideConfigFieldForm from './form-config-shown';
import EnableSuggestionForm from './form-enable-suggestion';
import TargetFieldForm from './form-target-field';
import TargetViewIdForm from './form-target-view-id';
import WordCloudForm from './form-word-cloud';

const Component: FC = () => (
  <Stack gap='lg'>
    <FormSection
      title='タグを編集・表示するフィールド'
      description={
        <>
          タグの編集・表示を行うフィールドを選択してください。
          <br />
          設定できるフィールドはテキストフィールドのみです。
        </>
      }
    >
      <TargetFieldForm />
    </FormSection>
    <FormSection
      title='タグの設定情報を格納するフィールド'
      description={
        <>
          タグの設定情報を格納するフィールドを選択してください。
          <br />
          タグを正しく表示するために必要となるもので、ユーザーに表示する必要はありません。
        </>
      }
    >
      <ConfigFieldForm />
    </FormSection>
    <FormSection
      title='タグの設定情報フィールドの表示有無'
      description='タグの設定情報をレコード編集画面、詳細画面で表示するか選択してください。'
    >
      <HideConfigFieldForm />
    </FormSection>
    <FormSection
      title='タグサジェスト機能'
      description={
        <>
          タグ入力時に、既存のタグをサジェストする機能を有効にするか選択してください。
          <br />
          有効にすると、同じアプリ内で使用済みのタグが入力候補として表示されます。
        </>
      }
    >
      <EnableSuggestionForm />
    </FormSection>
    <FormSection
      title='タグクリック時に表示する一覧'
      description='レコード編集画面で作成されたタグをクリックした際に遷移する一覧を選択してください。'
    >
      <TargetViewIdForm />
    </FormSection>
    <FormSection
      title='ワードクラウド機能を表示する一覧'
      description={
        <>
          タグのワードクラウドを表示する一覧を選択してください。
          <br />
          設定できる一覧は表示形式がカスタマイズの一覧のみです。
        </>
      }
    >
      <WordCloudForm />
    </FormSection>
    <DeleteButton />
  </Stack>
);

export default Component;
