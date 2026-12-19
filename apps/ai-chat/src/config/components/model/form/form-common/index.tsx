import { FormDescription, FormSection, Stack, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
import {
  enablesAnimationAtom,
  enablesEnterAtom,
  enablesShiftEnterAtom,
} from '@/config/states/plugin';
import ApiKeyForm from './form-api-key';
import LogAppIdForm from './form-log-app-id';
import FormLogFileField from './form-log-file-field';
import LogV2FieldsForm from './form-log-v2-fields';
import OutputAppIdForm from './form-output-app-id';
import OutputContentForm from './form-output-content';
import FormOutputFileField from './form-output-file-field';
import OutputKeyForm from './form-output-key';
import ViewIdState from './form-view-id';
import AiProviderTypeForm from './provider-type';

export default function FormCommon() {
  const [enablesEnter, setEnablesEnter] = useAtom(enablesEnterAtom);
  const [enablesShiftEnter, setEnablesShiftEnter] = useAtom(enablesShiftEnterAtom);
  const [enablesAnimation, setEnablesAnimation] = useAtom(enablesAnimationAtom);

  return (
    <div className='max-w-4xl'>
      <Stack gap='lg'>
        <FormSection
          title='APIキー*'
          description={
            <Stack gap='xs'>
              <span>プラグインで使用するAPIキーを入力してください。</span>
              <span>
                発行手順はAIプロバイダーによって異なるため、各プロバイダーのドキュメントを参照してください。
              </span>
              <span>
                OpenAI:{' '}
                <a
                  href='https://platform.openai.com/account/api-keys'
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-primary underline'
                >
                  API Keys
                </a>
              </span>
              <span>
                OpenRouter:{' '}
                <a
                  href='https://openrouter.ai/settings/keys'
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-primary underline'
                >
                  API Keys
                </a>
              </span>
            </Stack>
          }
        >
          <Stack gap='md'>
            <AiProviderTypeForm />
            <ApiKeyForm />
          </Stack>
        </FormSection>

        <FormSection
          title='チャット画面を表示するビューID*'
          description={
            <Stack gap='xs'>
              <span>AIとの対話を行う一覧。</span>
              <span>選択できるのは、表示形式を「カスタマイズ」に設定した一覧のみです。</span>
            </Stack>
          }
        >
          <ViewIdState />
        </FormSection>

        <FormSection
          title='対話ログ設定(ユーザーによって削除可能)'
          description={
            <Stack gap='xs'>
              <span>過去行ったAIとのやり取りを記憶するアプリと対象フィールドの設定。</span>
              <span>ここで設定したデータはユーザーによって画面から削除することができます。</span>
            </Stack>
          }
        >
          <Stack gap='md'>
            <OutputAppIdForm />
            <Stack gap='xs'>
              <FormDescription>
                キー情報は「文字列一行」フィールドのみ選択可能で、「値の重複を禁止する」がチェックされている必要があります。
              </FormDescription>
              <OutputKeyForm />
            </Stack>
            <OutputContentForm />
            <Stack gap='xs'>
              <FormDescription>
                添付ファイルを保存するフィールドを選択してください。ファイルフィールドのみ選択可能です。
              </FormDescription>
              <FormOutputFileField />
            </Stack>
          </Stack>
        </FormSection>

        <FormSection
          title='対話ログ設定(ユーザーによって削除不可)'
          description={
            <Stack gap='xs'>
              <span>過去行ったAIとのやり取りを記憶するアプリと対象フィールドの設定。</span>
              <span>ここで設定したデータはユーザーが削除しても残り続けます。</span>
            </Stack>
          }
        >
          <Stack gap='md'>
            <LogAppIdForm />
            <LogV2FieldsForm />
            <Stack gap='xs'>
              <FormDescription>
                添付ファイルを保存するフィールドを選択してください。ファイルフィールドのみ選択可能です。
              </FormDescription>
              <FormLogFileField />
            </Stack>
          </Stack>
        </FormSection>

        <FormSection
          title='送信オプション'
          description='送信用のショートカットを設定することができます。'
        >
          <Stack gap='xs'>
            <SwitchRow
              label='Enterキーで送信'
              checked={enablesEnter}
              onCheckedChange={setEnablesEnter}
            />
            <SwitchRow
              label='Shift + Enterキーで送信'
              checked={enablesShiftEnter}
              onCheckedChange={setEnablesShiftEnter}
            />
          </Stack>
        </FormSection>

        <FormSection
          title='アニメーションの設定'
          description='このオプションを有効にすると、AIの返答をアニメーションで表示することができます。'
        >
          <SwitchRow
            label='アニメーションを有効にする'
            checked={enablesAnimation}
            onCheckedChange={setEnablesAnimation}
          />
        </FormSection>
      </Stack>
    </div>
  );
}
