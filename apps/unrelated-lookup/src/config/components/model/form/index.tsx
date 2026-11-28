import { JotaiSwitch, JotaiTogglePanel, QueryBuilder } from '@konomi-app/kintone-utilities-jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import type { FC } from 'react';
import { srcAppPropertiesState } from '@/config/states/kintone';
import { PluginErrorBoundary } from '@/lib/components/error-boundary';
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

const Component: FC = () => (
  <div className='p-4'>
    <PluginFormSection>
      <PluginFormTitle>対象フィールド(ルックアップボタンを設置するフィールド)</PluginFormTitle>
      <PluginFormDescription>
        <span style={{ color: 'red' }}>文字列1行フィールドを選択してください。</span>
        <span style={{ color: 'orangered' }}>
          ルックアップフィールドを使用することも可能ですが、非推奨です。
        </span>
      </PluginFormDescription>
      <PluginFormDescription last>
        また、対象フィールドにボタンを設置するため、アプリ設定からフィールドの幅に余裕を持たせてください。
      </PluginFormDescription>

      <ConditionTypeForm />

      <JotaiTogglePanel
        className='px-4 py-2 ml-4 mt-2 border-l'
        atom={conditionTypeAtom}
        shouldShow={(value) => value === 'subtable'}
      >
        <PluginFormSection>
          <h3 className='text-base font-bold'>対象となるサブテーブル</h3>
          <PluginFormDescription last>
            ルックアップを設定するサブテーブルを選択してください。
          </PluginFormDescription>
          <DstSubtableForm />

          <JotaiTogglePanel
            className='px-4 py-2 ml-4 mt-2 border-l'
            atom={dstSubtableFieldCodeAtom}
            shouldShow={(value) => !!value}
          >
            <PluginFormSection>
              <h3 className='text-base font-bold'>対象フィールド</h3>
              <PluginFormDescription last>
                サブテーブル内の対象フィールドを選択してください。
              </PluginFormDescription>
              <DstFieldForm />
            </PluginFormSection>
          </JotaiTogglePanel>
        </PluginFormSection>
      </JotaiTogglePanel>
      <JotaiTogglePanel
        className='mt-8'
        atom={conditionTypeAtom}
        shouldShow={(value) => value !== 'subtable'}
      >
        <DstFieldForm />
      </JotaiTogglePanel>
    </PluginFormSection>

    <PluginFormSection>
      <PluginFormTitle>参照先アプリ</PluginFormTitle>
      <PluginFormDescription last>
        標準機能の「関連付けるアプリ」にあたる、ルックアップの取得先アプリを選択してください。
      </PluginFormDescription>
      <SrcAppForm />
    </PluginFormSection>

    <PluginFormSection>
      <PluginFormTitle>
        取得するフィールド(ボタンを設置したフィールドに反映するフィールド)
      </PluginFormTitle>
      <PluginFormDescription last>
        標準機能の「コピー元のフィールド」にあたる、ルックアップを実行した際に取得先からコピーするフィールドを選択してください。
      </PluginFormDescription>
      <SrcFieldForm />
    </PluginFormSection>

    <PluginFormSection>
      <PluginFormTitle>他のフィールドのコピー</PluginFormTitle>
      <PluginFormDescription>
        ルックアップ実行時に、併せてコピーするフィールドの設定を行います。
      </PluginFormDescription>
      <PluginFormDescription last>
        このアプリに存在するコピー元となるフィールドと、取得先アプリに存在するコピー先となるフィールドを選択してください。
      </PluginFormDescription>
      <CopiesForm />
    </PluginFormSection>

    <PluginFormSection>
      <PluginFormTitle>コピー元のレコードの選択時に表示するフィールド</PluginFormTitle>
      <PluginFormDescription>
        ルックアップ実行時に、対象レコードを選択するダイアログ上に表示するフィールドを選択してください。
      </PluginFormDescription>
      <PluginFormDescription last>
        ここで設定した並び順が、そのままテーブルヘッダーの並び順に反映されます。
      </PluginFormDescription>
      <DisplayFieldsForm />
    </PluginFormSection>

    <PluginFormSection>
      <PluginFormTitle>コピー元レコードの取得条件</PluginFormTitle>
      <PluginFormDescription>
        ルックアップ実行時に、対象レコードを絞り込む条件を設定します。
      </PluginFormDescription>
      <PluginFormDescription last>
        ここで指定した条件に合致するレコードのみが、ルックアップの対象となります。
      </PluginFormDescription>
      <QueryBuilder queryAtom={queryAtom} fieldsAtom={srcAppPropertiesState} locale={LANGUAGE} />
    </PluginFormSection>

    <PluginFormSection>
      <PluginFormTitle>対象データの動的絞り込み</PluginFormTitle>
      <PluginFormDescription>
        参照するデータを、編集しているレコードの特定のフィールドの値によって動的に絞り込むことができます。
      </PluginFormDescription>
      <PluginFormDescription last>
        検索条件にグループ選択フィールドまたは組織選択フィールドを指定し、検索するフィールドにユーザーが入るフィールド(作成者など)を指定した場合、グループや組織に所属するユーザーを絞り込むことができます。
      </PluginFormDescription>
      <DynamicConditionsForm />
    </PluginFormSection>

    <PluginFormSection>
      <PluginFormTitle>並び替え条件</PluginFormTitle>
      <PluginFormDescription last>
        対象レコードを選択するダイアログ上で表示するレコードの並び順を設定します。
      </PluginFormDescription>
      <SortCriteriaForm />
    </PluginFormSection>

    <PluginFormSection>
      <PluginFormTitle>ページネーションの設定</PluginFormTitle>
      <PluginFormDescription last>
        対象レコードを選択するダイアログ上で、1ページあたりに表示するレコードの件数を設定します。
      </PluginFormDescription>
      <PaginationChunkForm />
    </PluginFormSection>

    <PluginFormSection>
      <PluginFormTitle>ルックアップの動的有効・無効設定</PluginFormTitle>
      <PluginFormDescription>
        特定のフィールドの値に基づいて、このルックアップ設定の有効・無効を動的に切り替えることができます。
      </PluginFormDescription>
      <PluginFormDescription last>
        同一のフィールドに対して複数のルックアップ設定を作成し、この機能を使って条件に応じて参照するアプリを動的に切り替えることができます。設定の優先度は、プラグイン設定の「設定〇」の数字が大きいほど高くなります。
      </PluginFormDescription>
      <JotaiSwitch
        label='ルックアップの有効・無効を動的に切り替える'
        atom={isLookupToggleEnabledAtom}
      />
      <JotaiTogglePanel
        className='px-4 py-2 ml-4 mt-2 border-l'
        atom={isLookupToggleEnabledAtom}
        shouldShow={(value) => !!value}
      >
        <PluginFormDescription last>
          すべての条件を満たす場合にこのルックアップ設定が有効になります。
        </PluginFormDescription>
        <LookupToggleForm />
      </JotaiTogglePanel>
    </PluginFormSection>

    <PluginFormSection>
      <PluginFormTitle>その他のオプション</PluginFormTitle>
      <PluginFormDescription last></PluginFormDescription>
      <div className='flex flex-col gap-1'>
        <div className='px-4 py-2 ml-4 mt-2 border-l'>
          <h3 className='text-base font-bold'>標準機能との連携</h3>
          <JotaiSwitch
            label='コピー先に標準のルックアップフィールドが存在する場合、取得完了後自動的にルックアップを実行する'
            atom={autoLookupAtom}
          />
        </div>
        <div className='px-4 py-2 ml-4 mt-2 border-l'>
          <h3 className='text-base font-bold'>レコード保存時のふるまい</h3>
          <div className='grid gap-1'>
            <JotaiSwitch
              label='レコード保存時に、ルックアップが実行されていない場合はエラーを表示する'
              atom={enablesValidationAtom}
            />
            {/* <JotaiSwitch
              label='レコード保存時に、ルックアップを実行する'
              atom={saveAndLookupAtom}
            /> */}
          </div>
        </div>

        <div className='px-4 py-2 ml-4 mt-2 border-l'>
          <h3 className='text-base font-bold'>あいまい検索の設定</h3>
          <div className='grid gap-1'>
            <JotaiSwitch
              label='絞り込みの際、アルファベットの大文字と小文字を区別する'
              atom={isCaseSensitiveAtom}
            />
            <JotaiSwitch
              label='絞り込みの際、カタカナとひらがなを区別する'
              atom={isKatakanaSensitiveAtom}
            />
            <JotaiSwitch
              label='絞り込みの際、半角カナと全角カナを区別する'
              atom={isHankakuKatakanaSensitiveAtom}
            />
            <JotaiSwitch
              label='絞り込みの際、全角英数字と半角英数字を区別する'
              atom={isZenkakuEisujiSensitiveAtom}
            />
          </div>
        </div>
        <div className='px-4 py-2 ml-4 mt-2 border-l'>
          <h3 className='text-base font-bold'>高速化</h3>
          <PluginFormDescription>
            高速化を有効にすると、ルックアップが実行される前からレコードのキャッシュを開始し、検索速度を向上させることができます。API使用回数を抑えたい場合は無効にしてください。
          </PluginFormDescription>
          <JotaiSwitch label='高速化を有効にする' atom={enablesCacheAtom} />

          <JotaiTogglePanel className='px-4 py-2 ml-4 mt-2 border-l' atom={enablesCacheAtom}>
            <h3 className='text-base font-bold'>キャッシュ</h3>
            <PluginFormDescription>
              有効にすると、レコードをブラウザ内(IndexedDB)に保存し、次回表示時に即座に一覧を表示した上で裏側で最新の状態に自動同期します。ブラウザを閉じても最大24時間はキャッシュが残ります。
            </PluginFormDescription>
            <JotaiSwitch label='永続キャッシュを有効にする' atom={enablesPersistentCacheAtom} />
          </JotaiTogglePanel>
        </div>
        <div className='px-4 py-2 ml-4 mt-2 border-l'>
          <h3 className='text-base font-bold'>フェールソフトモード</h3>
          <PluginFormDescription>
            フェールソフトモードを有効にすると、プラグイン設定に誤りがありレコードの取得が正常に行えない場合でも、全件取得を行うことでエラーを回避します。
          </PluginFormDescription>
          <JotaiSwitch label='フェールソフトモードを有効にする' atom={isFailSoftEnabledAtom} />
        </div>
      </div>
    </PluginFormSection>

    <DeleteButton />
  </div>
);

export default function Form() {
  return (
    <PluginErrorBoundary>
      <Component />
    </PluginErrorBoundary>
  );
}
