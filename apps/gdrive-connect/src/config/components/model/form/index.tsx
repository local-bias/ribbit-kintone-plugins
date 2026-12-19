import {
  FieldCombobox,
  FormSection,
  MultiFieldCombobox,
  Radio,
  RadioGroup,
  Skeleton,
  SpaceCombobox,
  Stack,
  TextField,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import {
  currentAppFieldsAtom,
  currentAppSpaceFieldsAtom,
  currentAppTextFieldsAtom,
} from '@/config/states/kintone';
import {
  folderCreationTriggerAtom,
  folderIdFieldCodeAtom,
  folderNameFieldCodesAtom,
  getConditionPropertyAtom,
  isConditionIdUnselectedAtom,
  parentFolderIdAtom,
  targetSpaceIdAtom,
} from '@/config/states/plugin';
import { FOLDER_CREATION_TRIGGER_OPTIONS } from '@/lib/plugin';
import type { FolderCreationTrigger } from '@/schema/plugin-config';

import CommonSettings from './common';
import DeleteButton from './condition-delete-button';

const memoAtom = getConditionPropertyAtom('memo');

function FormError({ label, error }: { label: string; error: unknown }) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <TextField
      label={label}
      value=''
      readOnly
      error={`情報の取得に失敗しました: ${message}`}
      width='lg'
    />
  );
}

function MemoField() {
  const [memo, setMemo] = useAtom(memoAtom);
  return (
    <TextField label='メモ' value={memo} onChange={(e) => setMemo(e.target.value)} width='md' />
  );
}

function TargetSpaceSelectComponent() {
  const spaces = useAtomValue(currentAppSpaceFieldsAtom);
  const [targetSpaceId, setTargetSpaceId] = useAtom(targetSpaceIdAtom);

  return (
    <SpaceCombobox
      spaceIds={spaces.map((field) => field.elementId).filter((id): id is string => Boolean(id))}
      value={targetSpaceId}
      onChange={setTargetSpaceId}
      label='表示スペース'
      placeholder='スペースフィールドを検索'
      width='lg'
      labels={{ noOptions: 'スペースフィールドが見つかりません' }}
    />
  );
}

function TargetSpaceSelect() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => <FormError label='表示スペース' error={error} />}
    >
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <TargetSpaceSelectComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

function ParentFolderIdField() {
  const [parentFolderId, setParentFolderId] = useAtom(parentFolderIdAtom);
  return (
    <TextField
      label='親フォルダID'
      placeholder='フォルダIDまたはhttps://drive.google.com/drive/folders/...'
      value={parentFolderId}
      onChange={(e) => setParentFolderId(e.target.value)}
      width='lg'
    />
  );
}

function FolderCreationTriggerField() {
  const [trigger, setTrigger] = useAtom(folderCreationTriggerAtom);
  return (
    <RadioGroup
      aria-label='フォルダの作成タイミング'
      value={trigger}
      onValueChange={(value) => setTrigger(value as FolderCreationTrigger)}
    >
      {FOLDER_CREATION_TRIGGER_OPTIONS.map((option) => (
        <Radio key={option.value} value={option.value} label={option.label} />
      ))}
    </RadioGroup>
  );
}

function FolderIdFieldSelectComponent() {
  const fields = useAtomValue(currentAppTextFieldsAtom);
  const [folderIdFieldCode, setFolderIdFieldCode] = useAtom(folderIdFieldCodeAtom);
  return (
    <FieldCombobox
      fields={fields}
      value={folderIdFieldCode}
      onChange={(code) => setFolderIdFieldCode(code)}
      label='フォルダID保存先フィールド'
      placeholder='単一行テキストフィールドを検索'
      width='lg'
    />
  );
}

function FolderIdFieldSelect() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <FormError label='フォルダID保存先フィールド' error={error} />
      )}
    >
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <FolderIdFieldSelectComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

function FolderNameFieldsSelectComponent() {
  const fields = useAtomValue(currentAppFieldsAtom);
  const [folderNameFieldCodes, setFolderNameFieldCodes] = useAtom(folderNameFieldCodesAtom);
  return (
    <MultiFieldCombobox
      fields={fields}
      values={folderNameFieldCodes}
      onChange={(codes) => setFolderNameFieldCodes(codes)}
      label='フォルダ名に使用するフィールド'
      placeholder='フォルダ名に含めるフィールドを検索'
      width='full'
    />
  );
}

function FolderNameFieldsSelect() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <FormError label='フォルダ名に使用するフィールド' error={error} />
      )}
    >
      <Suspense fallback={<Skeleton width='full' height='input' />}>
        <FolderNameFieldsSelectComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

function FormContent() {
  return (
    <Stack gap='lg'>
      <FormSection
        title='メモ'
        description='このタブを識別するためのメモです。サイドバーのタブ名として表示されます。'
      >
        <MemoField />
      </FormSection>
      <FormSection
        title='表示先'
        description='レコード詳細画面・編集画面に配置したスペースフィールドを選択します。'
      >
        <TargetSpaceSelect />
      </FormSection>
      <FormSection
        title='Googleドライブフォルダ'
        description='レコードごとのフォルダを作成する、親フォルダのIDまたはURLを入力してください。このフォルダは、認証に使用するGoogleアカウントに共有しておく必要があります。'
      >
        <ParentFolderIdField />
      </FormSection>
      <FormSection
        title='フォルダの作成タイミング'
        description='Googleドライブフォルダをいつ作成するかを選択します。'
      >
        <FolderCreationTriggerField />
      </FormSection>
      <FormSection
        title='フォルダIDの保存先'
        description='作成したGoogleドライブフォルダのIDを保存する、単一行テキストフィールドを選択してください。'
      >
        <FolderIdFieldSelect />
      </FormSection>
      <FormSection
        title='フォルダ名'
        description='選択したフィールドの値を使ってフォルダ名を生成します(レコード番号は常に先頭に付与されます)。'
      >
        <FolderNameFieldsSelect />
      </FormSection>
      <DeleteButton />
    </Stack>
  );
}

function PluginForm() {
  const commonSettingsShown = useAtomValue(isConditionIdUnselectedAtom);
  return commonSettingsShown ? <CommonSettings /> : <FormContent />;
}

export default PluginForm;
