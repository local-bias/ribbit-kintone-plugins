import { Alert, Button, FormSection, Stack, SwitchRow } from '@repo/design-system';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import {
  conditionDesignAtom,
  conditionEnabledAtom,
  conditionUseCommonDesignAtom,
  configErrorAtom,
  isCommonSettingsSelectedAtom,
  selectedConditionIdAtom,
  selectedConditionWarningsAtom,
} from '@/config/states/plugin';
import CommonForm from './common-form';
import DeleteButton from './condition-delete-button';
import { DesignEditor } from './design-editor';
import FieldCodeForm from './form-fieldcode';
import TargetEventsForm from './form-target-events';
import { HintEditor } from './hint-editor';
import Preview from './preview';

function ConditionStatusBanner() {
  const [enabled, setEnabled] = useAtom(conditionEnabledAtom);
  const warnings = useAtomValue(selectedConditionWarningsAtom);

  return (
    <Stack gap='sm'>
      <SwitchRow
        checked={enabled}
        onCheckedChange={setEnabled}
        label='この設定を有効にする'
        description='無効にすると設定を残したままアプリ画面での表示を一時停止できます。'
      />

      {!enabled && (
        <Alert tone='info'>
          この設定は現在無効です。アプリ画面にツールチップは表示されません。
        </Alert>
      )}

      {warnings.length > 0 && (
        <Alert tone='warning' title='設定の確認が必要です'>
          <ul className='m-0 list-disc space-y-1 pl-4 text-sm'>
            {warnings.map((warning) => (
              <li key={warning.code}>{warning.message}</li>
            ))}
          </ul>
        </Alert>
      )}
    </Stack>
  );
}

function ConditionDesignSection() {
  const [useCommonDesign, setUseCommonDesign] = useAtom(conditionUseCommonDesignAtom);
  const setSelectedConditionId = useSetAtom(selectedConditionIdAtom);

  return (
    <Stack gap='lg'>
      <FormSection
        title='デザイン設定'
        description='共通設定のデフォルトデザインをそのまま使うか、このフィールド専用のデザインを個別設定するかを選択できます。'
      >
        <Stack gap='sm'>
          <SwitchRow
            checked={useCommonDesign}
            onCheckedChange={setUseCommonDesign}
            label='共通設定のデザインを使用する'
          />
          {useCommonDesign && (
            <div>
              <Button size='sm' variant='outline' onClick={() => setSelectedConditionId(null)}>
                共通設定を編集する
              </Button>
            </div>
          )}
        </Stack>
      </FormSection>

      {!useCommonDesign && <DesignEditor designAtom={conditionDesignAtom} />}
    </Stack>
  );
}

function ConditionForm() {
  return (
    <Stack gap='lg'>
      <ConditionStatusBanner />

      <FormSection
        title='フィールドコード'
        description='ラベルを表示するフィールドのフィールドコードを選択してください。'
      >
        <FieldCodeForm />
      </FormSection>

      <FormSection
        title='表示するヒント'
        description='フィールドに表示されたアイコンを操作した際に表示されるヒントの内容を入力してください。リッチエディタ、またはHTMLの直接入力から編集方法を選択できます。'
      >
        <HintEditor />
      </FormSection>

      <FormSection
        title='対象画面'
        description='ツールチップを表示する画面を制御します。チェックを外した画面では、ツールチップは表示されません。'
      >
        <TargetEventsForm />
      </FormSection>

      <ConditionDesignSection />

      <FormSection
        title='プレビュー'
        description='以下に設定した内容をプレビューします。環境の違いにより、画面によっては全く同じ表示にならない可能性がある点に注意してください。'
      >
        <Preview />
      </FormSection>

      <DeleteButton />
    </Stack>
  );
}

export default function ConfigForm() {
  const isCommonSelected = useAtomValue(isCommonSettingsSelectedAtom);
  const configError = useAtomValue(configErrorAtom);

  return (
    <Stack gap='lg'>
      {configError && (
        <Alert tone='warning' title='保存済み設定の復元に失敗しました'>
          既存設定の上書きを防ぐため保存をロックしています。設定をリセットするか、正常な設定ファイルをインポートしてから保存してください。
        </Alert>
      )}
      {isCommonSelected ? <CommonForm /> : <ConditionForm />}
    </Stack>
  );
}
