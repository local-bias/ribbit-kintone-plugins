import {
  FormSection,
  NumberField,
  Stack,
  SwitchRow,
  TextareaField,
  TextField,
} from '@repo/design-system';
import { useAtom } from 'jotai';
import {
  aiIconAtom,
  allowImageGenerationAtom,
  allowImageUploadAtom,
  assistantDescriptionAtom,
  assistantNameAtom,
  maxTokensAtom,
  promptIdAtom,
  systemPromptAtom,
} from '@/config/states/plugin';
import AiModelForm from './ai-model';
import DeleteButton from './condition-delete-button';
import ExamplesForm from './examples';
import FactCheckToggle from './fact-check-toggle';
import HtmlOutputToggle from './html-output-toggle';
import QuickRepliesToggle from './quick-replies-toggle';
import ReasoningEffortForm from './reasoning-effort';
import TemperatureForm from './temperature';
import VerbosityForm from './verbosity';
import WebSearchSwitch from './web-search';

export default function FormAssistants() {
  const [assistantName, setAssistantName] = useAtom(assistantNameAtom);
  const [assistantDescription, setAssistantDescription] = useAtom(assistantDescriptionAtom);
  const [systemPrompt, setSystemPrompt] = useAtom(systemPromptAtom);
  const [promptId, setPromptId] = useAtom(promptIdAtom);
  const [aiIcon, setAiIcon] = useAtom(aiIconAtom);
  const [allowImageUpload, setAllowImageUpload] = useAtom(allowImageUploadAtom);
  const [allowImageGeneration, setAllowImageGeneration] = useAtom(allowImageGenerationAtom);
  const [maxTokens, setMaxTokens] = useAtom(maxTokensAtom);

  return (
    <div className='max-w-4xl'>
      <Stack gap='lg'>
        <FormSection
          title='アシスタント名'
          description={
            <Stack gap='xs'>
              <span>画面上に表示するアシスタントの名前</span>
              <span>ユーザーがどの役割のAIを使用するかを判断するために使用されます。</span>
            </Stack>
          }
        >
          <TextField
            label='アシスタント名'
            placeholder='ChatGPT'
            value={assistantName}
            width='lg'
            onChange={(event) => setAssistantName(event.currentTarget.value)}
          />
        </FormSection>

        <FormSection
          title='アシスタントの詳細'
          description='アシスタントがどういった役割を持っているのか説明文を追加します。'
        >
          <TextareaField
            label='アシスタントの説明'
            placeholder='ChatGPTは、OpenAIが提供するAIを使用して、ユーザーとの対話を行うことができます。'
            rows={4}
            value={assistantDescription}
            width='full'
            onChange={(event) => setAssistantDescription(event.currentTarget.value)}
          />
        </FormSection>

        <FormSection
          title='使用するAIモデル*'
          description={
            <Stack gap='xs'>
              <span>
                AIプロバイダーが提供しているAIモデルの設定。使用するモデルによって、発生する料金が変化します。詳細は
                <a
                  href='https://openai.com/pricing'
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-primary underline'
                >
                  OpenAIの料金表
                </a>
                もしくは
                <a
                  href='https://openrouter.ai/models'
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-primary underline'
                >
                  OpenRouterのモデル一覧
                </a>
                をご確認ください。
              </span>
              <span>
                ファインチューニングされたモデルをお持ちの場合や、選択肢にないモデルを使用されたい場合は、直接入力することで使用することができます。
              </span>
              <span className='text-destructive-fg-soft'>
                ご契約のプランによっては、一部のモデルを使用することができない場合があります。
              </span>
            </Stack>
          }
        >
          <AiModelForm />
        </FormSection>

        <FormSection
          title='AIの役割の設定 (システムプロンプト)'
          description='このアプリで使用するAIに、予め設定された役割を割り当てることができます。'
        >
          <TextareaField
            label='AIの役割'
            placeholder='あなたはITコンサルタントです。質問に対して、ITサービスを活用して適切に解決方法を提案してください。口調はあまり固すぎない敬語で話してください。'
            rows={6}
            value={systemPrompt}
            width='full'
            onChange={(event) => setSystemPrompt(event.currentTarget.value)}
          />
        </FormSection>

        <FormSection
          title='プロンプトID (Chat prompts)'
          description={
            <Stack gap='xs'>
              <span>OpenAIのダッシュボードで作成したプロンプトIDを設定します(任意)。</span>
              <span>
                AIプロバイダーがOpenAIの場合のみ有効です。プロンプトIDは「pmpt_」から始まります。
              </span>
            </Stack>
          }
        >
          <TextField
            label='プロンプトID'
            placeholder='pmpt_xxxxxxxxxxxxxxxxxxxxx'
            value={promptId}
            width='lg'
            onChange={(event) => setPromptId(event.currentTarget.value)}
          />
        </FormSection>

        <FormSection
          title='回答のランダム性'
          description='数値を大きくするほど、同一の質問に対しても回答が変化します。'
        >
          <TemperatureForm />
        </FormSection>

        <FormSection
          title='推論レベル'
          description={
            <Stack gap='xs'>
              <span>AIがどれだけ深く推論を行うかを設定します。</span>
              <span>
                <span className='text-destructive-fg-soft'>
                  この設定は、一部のモデルでのみ有効です。
                </span>
                AIモデルが対応していないパラメータを設定した場合、エラーになる可能性があります。
              </span>
            </Stack>
          }
        >
          <ReasoningEffortForm />
        </FormSection>

        <FormSection
          title='回答の詳細度'
          description={
            <Stack gap='xs'>
              <span>AIがどれだけ詳しく回答するかを設定します。</span>
              <span>
                <span className='text-destructive-fg-soft'>
                  この設定は、一部のモデルでのみ有効です。
                </span>
                AIモデルが対応していないパラメータを設定した場合、エラーになる可能性があります。
              </span>
            </Stack>
          }
        >
          <VerbosityForm />
        </FormSection>

        <FormSection
          title='アイコンの設定'
          description='AIが回答した際のアイコンを、設定した画像に変更することができます。'
        >
          <TextField
            label='AIのアイコン'
            placeholder='https://'
            value={aiIcon}
            width='lg'
            onChange={(event) => setAiIcon(event.currentTarget.value)}
          />
        </FormSection>

        <FormSection
          title='画像読み込み'
          description={
            <Stack gap='xs'>
              <span>
                このアシスタントにテキストに加えて、画像の読み取りを許可するかどうかを設定します。
              </span>
              <span>
                <span className='text-destructive-fg-soft'>
                  使用するAIモデルによっては、この設定を有効にしても画像の読み取りができない場合があります。
                </span>
                AIモデル毎の対応状況は、
                <a
                  href='https://platform.openai.com/docs/models'
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-primary underline'
                >
                  OpenAIのドキュメント
                </a>
                をご確認ください。
              </span>
            </Stack>
          }
        >
          <SwitchRow
            label='画像の読み込みを有効にする'
            checked={allowImageUpload}
            onCheckedChange={setAllowImageUpload}
          />
        </FormSection>

        <WebSearchSwitch />
        <HtmlOutputToggle />
        <QuickRepliesToggle />
        <FactCheckToggle />

        <FormSection
          title='画像生成'
          description={
            <Stack gap='xs'>
              <span>このアシスタントにAIによる画像生成を許可するかどうかを設定します。</span>
              <span>
                <span className='text-destructive-fg-soft'>
                  使用するAIモデルによっては、この設定を有効にしても画像の生成ができない場合があります。
                </span>
                画像生成に対応したモデルを使用している場合のみ有効です。
              </span>
            </Stack>
          }
        >
          <SwitchRow
            label='画像生成を有効にする'
            checked={allowImageGeneration}
            onCheckedChange={setAllowImageGeneration}
          />
        </FormSection>

        <FormSection
          title='返答の長さの最大値'
          description={
            <Stack gap='xs'>
              <span>AIが返答する文章の最大の長さを設定します。</span>
              <span>
                この設定を有効にすると、指定されたトークン数に達した時点で返答を終了します。
              </span>
              <span>
                少なすぎる数値を設定すると、文章が不完全な状態で返答される可能性があります。
              </span>
              <span>0を設定した場合、モデルの設定に従います。</span>
              <span>
                文字列の長さにはトークンという独自の単位が使用されています。詳細は
                <a
                  href='https://platform.openai.com/tokenizer'
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-primary underline'
                >
                  OpenAIのドキュメント
                </a>
                をご確認ください。
              </span>
            </Stack>
          }
        >
          <NumberField
            label='返答の長さの最大値'
            value={maxTokens}
            min={0}
            step={1}
            emptyFallback={0}
            width='sm'
            onValueChange={setMaxTokens}
          />
        </FormSection>

        <FormSection
          title='例文の設定'
          description={
            <Stack gap='xs'>
              <span>このアシスタントに対してサンプルとなる文章を設定することができます。</span>
              <span>入力欄の上部に表示され、クリックすることで入力欄に自動で入力されます。</span>
            </Stack>
          }
        >
          <ExamplesForm />
        </FormSection>

        <DeleteButton />
      </Stack>
    </div>
  );
}
