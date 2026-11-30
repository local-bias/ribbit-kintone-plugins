import {
  PluginFormDescription,
  PluginFormSection,
  PluginFormTitle,
} from '@konomi-app/kintone-utilities-react';
import { Alert, AlertTitle, Button, FormControlLabel, Switch } from '@mui/material';
import { useAtom, useAtomValue, useSetAtom } from '@repo/jotai';
import {
  conditionDesignAtom,
  conditionEnabledAtom,
  conditionUseCommonDesignAtom,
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
    <div className='mb-4 flex flex-col gap-3'>
      <div className='flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-4 py-2.5'>
        <div>
          <div className='text-sm font-medium text-gray-800'>この設定を有効にする</div>
          <div className='text-xs text-gray-500'>
            無効にすると設定を残したままアプリ画面での表示を一時停止できます。
          </div>
        </div>
        <FormControlLabel
          sx={{ m: 0 }}
          control={
            <Switch
              checked={enabled}
              onChange={(_, checked) => setEnabled(checked)}
              color='primary'
            />
          }
          label={enabled ? '有効' : '無効'}
        />
      </div>

      {!enabled && (
        <Alert severity='info'>
          この設定は現在無効です。アプリ画面にツールチップは表示されません。
        </Alert>
      )}

      {warnings.length > 0 && (
        <Alert severity='warning'>
          <AlertTitle>設定の確認が必要です</AlertTitle>
          <ul className='m-0 pl-4 list-disc space-y-1 text-sm'>
            {warnings.map((warning) => (
              <li key={warning.code}>{warning.message}</li>
            ))}
          </ul>
        </Alert>
      )}
    </div>
  );
}

function ConditionDesignSection() {
  const [useCommonDesign, setUseCommonDesign] = useAtom(conditionUseCommonDesignAtom);
  const setSelectedConditionId = useSetAtom(selectedConditionIdAtom);

  return (
    <>
      <PluginFormSection>
        <PluginFormTitle>デザイン設定</PluginFormTitle>
        <PluginFormDescription last>
          共通設定のデフォルトデザインをそのまま使うか、このフィールド専用のデザインを個別設定するかを選択できます。
        </PluginFormDescription>
        <div className='flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-2.5'>
          <FormControlLabel
            sx={{ m: 0 }}
            control={
              <Switch
                checked={useCommonDesign}
                onChange={(_, checked) => setUseCommonDesign(checked)}
                color='primary'
              />
            }
            label='共通設定のデザインを使用する'
          />
          {useCommonDesign && (
            <Button size='small' variant='outlined' onClick={() => setSelectedConditionId(null)}>
              共通設定を編集する
            </Button>
          )}
        </div>
      </PluginFormSection>

      {!useCommonDesign && <DesignEditor designAtom={conditionDesignAtom} />}
    </>
  );
}

function ConditionForm() {
  return (
    <div className='p-4'>
      <ConditionStatusBanner />
      <PluginFormSection>
        <PluginFormTitle>フィールドコード</PluginFormTitle>
        <PluginFormDescription last>
          ラベルを表示するフィールドのフィールドコードを選択してください。
        </PluginFormDescription>
        <FieldCodeForm />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>表示するヒント</PluginFormTitle>
        <PluginFormDescription>
          フィールドに表示されたアイコンを操作した際に表示されるヒントの内容を入力してください。
        </PluginFormDescription>
        <PluginFormDescription last>
          リッチエディタ、またはHTMLの直接入力から編集方法を選択できます。
        </PluginFormDescription>
        <HintEditor />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>対象画面</PluginFormTitle>
        <PluginFormDescription>ツールチップを表示する画面を制御します</PluginFormDescription>
        <PluginFormDescription last>
          チェックを外した画面では、ツールチップは表示されません。
        </PluginFormDescription>
        <TargetEventsForm />
      </PluginFormSection>

      <ConditionDesignSection />

      <PluginFormSection>
        <PluginFormTitle>プレビュー</PluginFormTitle>
        <PluginFormDescription>以下に設定した内容をプレビューします。</PluginFormDescription>
        <PluginFormDescription last>
          環境の違いにより、画面によっては全く同じ表示にならない可能性がある点に注意してください。
        </PluginFormDescription>
        <Preview />
      </PluginFormSection>
      <DeleteButton />
    </div>
  );
}

export default function ConfigForm() {
  const isCommonSelected = useAtomValue(isCommonSettingsSelectedAtom);
  return isCommonSelected ? <CommonForm /> : <ConditionForm />;
}
