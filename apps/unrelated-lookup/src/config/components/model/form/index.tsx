import {
  Alert,
  FormDescription,
  FormSection,
  PluginErrorBoundary,
  QueryBuilder,
  Skeleton,
  Stack,
  Switch,
} from '@repo/design-system';
import { type PrimitiveAtom, useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import config from '@/../plugin.config.mjs';
import { srcAppPropertiesState } from '@/config/states/kintone';
import { LANGUAGE } from '@/lib/global';
import {
  autoLookupAtom,
  conditionTypeAtom,
  dstSubtableFieldCodeAtom,
  enablesCacheAtom,
  enablesPersistentCacheAtom,
  enablesValidationAtom,
  isCaseSensitiveAtom,
  isFailSoftEnabledAtom,
  isHankakuKatakanaSensitiveAtom,
  isKatakanaSensitiveAtom,
  isLookupToggleEnabledAtom,
  isZenkakuEisujiSensitiveAtom,
  queryAtom,
} from '../../../states/plugin';
import DeleteButton from './condition-delete-button';
import ConditionTypeForm from './form-condition-type';
import CopiesForm from './form-copies';
import DisplayFieldsForm from './form-display-fields';
import DstFieldForm from './form-dst-field';
import DstSubtableForm from './form-dst-subtable';
import DynamicConditionsForm from './form-dynamic-conditions';
import LookupToggleForm from './form-lookup-toggle';
import PaginationChunkForm from './form-pagination-chunk';
import SortCriteriaForm from './form-sort-criteria';
import SrcAppForm from './form-src-app';
import SrcFieldForm from './form-src-field';

function BoundSwitch({ atom, label }: { atom: PrimitiveAtom<boolean>; label: string }) {
  const [checked, setChecked] = useAtom(atom);
  return <Switch checked={checked} onCheckedChange={setChecked} label={label} />;
}

function SrcQueryBuilderInner() {
  const [query, setQuery] = useAtom(queryAtom);
  const fields = useAtomValue(srcAppPropertiesState);
  return <QueryBuilder value={query} onChange={setQuery} fields={fields} locale={LANGUAGE} />;
}

function SrcQueryBuilder() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <Alert tone='destructive'>
          フィールド情報の取得に失敗しました:{' '}
          {error instanceof Error ? error.message : String(error)}
        </Alert>
      )}
    >
      <Suspense fallback={<Skeleton width='full' height='input' />}>
        <SrcQueryBuilderInner />
      </Suspense>
    </ErrorBoundary>
  );
}

function TargetFieldSection() {
  const conditionType = useAtomValue(conditionTypeAtom);
  const dstSubtableFieldCode = useAtomValue(dstSubtableFieldCodeAtom);

  return (
    <FormSection
      title='対象フィールド(ルックアップボタンを設置するフィールド)'
      description={
        <>
          <span className='block'>
            <span className='text-destructive-fg-soft'>
              文字列1行フィールドを選択してください。
            </span>
            <span className='text-warning-fg'>
              ルックアップフィールドを使用することも可能ですが、非推奨です。
            </span>
          </span>
          <span className='block'>
            また、対象フィールドにボタンを設置するため、アプリ設定からフィールドの幅に余裕を持たせてください。
          </span>
        </>
      }
    >
      <Stack gap='md'>
        <ConditionTypeForm />
        {conditionType === 'subtable' ? (
          <div className='ml-4 border-l border-border pl-4'>
            <Stack gap='md'>
              <Stack gap='xs'>
                <h3 className='m-0 text-md font-semibold text-fg'>対象となるサブテーブル</h3>
                <FormDescription>
                  ルックアップを設定するサブテーブルを選択してください。
                </FormDescription>
                <DstSubtableForm />
              </Stack>
              {dstSubtableFieldCode && (
                <div className='ml-4 border-l border-border pl-4'>
                  <Stack gap='xs'>
                    <h3 className='m-0 text-md font-semibold text-fg'>対象フィールド</h3>
                    <FormDescription>
                      サブテーブル内の対象フィールドを選択してください。
                    </FormDescription>
                    <DstFieldForm />
                  </Stack>
                </div>
              )}
            </Stack>
          </div>
        ) : (
          <DstFieldForm />
        )}
      </Stack>
    </FormSection>
  );
}

function LookupToggleSection() {
  const enabled = useAtomValue(isLookupToggleEnabledAtom);

  return (
    <FormSection
      title='ルックアップの動的有効・無効設定'
      description={
        <>
          <span className='block'>
            特定のフィールドの値に基づいて、このルックアップ設定の有効・無効を動的に切り替えることができます。
          </span>
          <span className='block'>
            同一のフィールドに対して複数のルックアップ設定を作成し、この機能を使って条件に応じて参照するアプリを動的に切り替えることができます。設定の優先度は、プラグイン設定の「設定〇」の数字が大きいほど高くなります。
          </span>
        </>
      }
    >
      <Stack gap='sm'>
        <BoundSwitch
          label='ルックアップの有効・無効を動的に切り替える'
          atom={isLookupToggleEnabledAtom}
        />
        {enabled && (
          <div className='ml-4 border-l border-border pl-4'>
            <Stack gap='sm'>
              <FormDescription>
                すべての条件を満たす場合にこのルックアップ設定が有効になります。
              </FormDescription>
              <LookupToggleForm />
            </Stack>
          </div>
        )}
      </Stack>
    </FormSection>
  );
}

function CacheOptionGroup() {
  const enablesCache = useAtomValue(enablesCacheAtom);

  return (
    <div className='ml-4 border-l border-border pl-4'>
      <Stack gap='xs'>
        <h3 className='m-0 text-md font-semibold text-fg'>高速化</h3>
        <FormDescription>
          高速化を有効にすると、ルックアップが実行される前からレコードのキャッシュを開始し、検索速度を向上させることができます。API使用回数を抑えたい場合は無効にしてください。
        </FormDescription>
        <BoundSwitch label='高速化を有効にする' atom={enablesCacheAtom} />
        {enablesCache && (
          <div className='ml-4 border-l border-border pl-4'>
            <Stack gap='xs'>
              <h3 className='m-0 text-md font-semibold text-fg'>キャッシュ</h3>
              <FormDescription>
                有効にすると、レコードをブラウザ内(IndexedDB)に保存し、次回表示時に即座に一覧を表示した上で裏側で最新の状態に自動同期します。ブラウザを閉じても最大24時間はキャッシュが残ります。
              </FormDescription>
              <BoundSwitch label='永続キャッシュを有効にする' atom={enablesPersistentCacheAtom} />
            </Stack>
          </div>
        )}
      </Stack>
    </div>
  );
}

const Component: FC = () => (
  <Stack gap='lg'>
    <TargetFieldSection />

    <FormSection
      title='参照先アプリ'
      description='標準機能の「関連付けるアプリ」にあたる、ルックアップの取得先アプリを選択してください。'
    >
      <SrcAppForm />
    </FormSection>

    <FormSection
      title='取得するフィールド(ボタンを設置したフィールドに反映するフィールド)'
      description='標準機能の「コピー元のフィールド」にあたる、ルックアップを実行した際に取得先からコピーするフィールドを選択してください。'
    >
      <SrcFieldForm />
    </FormSection>

    <FormSection
      title='他のフィールドのコピー'
      description={
        <>
          <span className='block'>
            ルックアップ実行時に、併せてコピーするフィールドの設定を行います。
          </span>
          <span className='block'>
            このアプリに存在するコピー元となるフィールドと、取得先アプリに存在するコピー先となるフィールドを選択してください。
          </span>
        </>
      }
    >
      <CopiesForm />
    </FormSection>

    <FormSection
      title='コピー元のレコードの選択時に表示するフィールド'
      description={
        <>
          <span className='block'>
            ルックアップ実行時に、対象レコードを選択するダイアログ上に表示するフィールドを選択してください。
          </span>
          <span className='block'>
            ここで設定した並び順が、そのままテーブルヘッダーの並び順に反映されます。
          </span>
        </>
      }
    >
      <DisplayFieldsForm />
    </FormSection>

    <FormSection
      title='コピー元レコードの取得条件'
      description={
        <>
          <span className='block'>
            ルックアップ実行時に、対象レコードを絞り込む条件を設定します。
          </span>
          <span className='block'>
            ここで指定した条件に合致するレコードのみが、ルックアップの対象となります。
          </span>
        </>
      }
    >
      <SrcQueryBuilder />
    </FormSection>

    <FormSection
      title='対象データの動的絞り込み'
      description={
        <>
          <span className='block'>
            参照するデータを、編集しているレコードの特定のフィールドの値によって動的に絞り込むことができます。
          </span>
          <span className='block'>
            検索条件にグループ選択フィールドまたは組織選択フィールドを指定し、検索するフィールドにユーザーが入るフィールド(作成者など)を指定した場合、グループや組織に所属するユーザーを絞り込むことができます。
          </span>
        </>
      }
    >
      <DynamicConditionsForm />
    </FormSection>

    <FormSection
      title='並び替え条件'
      description='対象レコードを選択するダイアログ上で表示するレコードの並び順を設定します。'
    >
      <SortCriteriaForm />
    </FormSection>

    <FormSection
      title='ページネーションの設定'
      description='対象レコードを選択するダイアログ上で、1ページあたりに表示するレコードの件数を設定します。'
    >
      <PaginationChunkForm />
    </FormSection>

    <LookupToggleSection />

    <FormSection title='その他のオプション'>
      <Stack gap='md'>
        <div className='ml-4 border-l border-border pl-4'>
          <Stack gap='xs'>
            <h3 className='m-0 text-md font-semibold text-fg'>標準機能との連携</h3>
            <BoundSwitch
              label='コピー先に標準のルックアップフィールドが存在する場合、取得完了後自動的にルックアップを実行する'
              atom={autoLookupAtom}
            />
          </Stack>
        </div>

        <div className='ml-4 border-l border-border pl-4'>
          <Stack gap='xs'>
            <h3 className='m-0 text-md font-semibold text-fg'>レコード保存時のふるまい</h3>
            <BoundSwitch
              label='レコード保存時に、ルックアップが実行されていない場合はエラーを表示する'
              atom={enablesValidationAtom}
            />
          </Stack>
        </div>

        <div className='ml-4 border-l border-border pl-4'>
          <Stack gap='xs'>
            <h3 className='m-0 text-md font-semibold text-fg'>あいまい検索の設定</h3>
            <Stack gap='xs'>
              <BoundSwitch
                label='絞り込みの際、アルファベットの大文字と小文字を区別する'
                atom={isCaseSensitiveAtom}
              />
              <BoundSwitch
                label='絞り込みの際、カタカナとひらがなを区別する'
                atom={isKatakanaSensitiveAtom}
              />
              <BoundSwitch
                label='絞り込みの際、半角カナと全角カナを区別する'
                atom={isHankakuKatakanaSensitiveAtom}
              />
              <BoundSwitch
                label='絞り込みの際、全角英数字と半角英数字を区別する'
                atom={isZenkakuEisujiSensitiveAtom}
              />
            </Stack>
          </Stack>
        </div>

        <CacheOptionGroup />

        <div className='ml-4 border-l border-border pl-4'>
          <Stack gap='xs'>
            <h3 className='m-0 text-md font-semibold text-fg'>フェールソフトモード</h3>
            <FormDescription>
              フェールソフトモードを有効にすると、プラグイン設定に誤りがありレコードの取得が正常に行えない場合でも、全件取得を行うことでエラーを回避します。
            </FormDescription>
            <BoundSwitch label='フェールソフトモードを有効にする' atom={isFailSoftEnabledAtom} />
          </Stack>
        </div>
      </Stack>
    </FormSection>

    <DeleteButton />
  </Stack>
);

export default function Form() {
  return (
    <PluginErrorBoundary config={config}>
      <Component />
    </PluginErrorBoundary>
  );
}
