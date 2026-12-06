import { BundledSidebar } from '@repo/kintone-react';
import type { TranslationFunction } from '@repo/utils';
import { useAtom, type WritableAtom } from 'jotai';
import type { ReactNode, SetStateAction } from 'react';
import type { PluginConfigNotifier } from './notifier';

type ConditionBase = { id: string };

export type ConfigSidebarContextMenuItem<Condition extends ConditionBase> = {
  component: ReactNode | ((condition: Condition) => ReactNode);
  onClick: (condition: Condition) => void;
};

export type ConfigSidebarPropsBase<Condition extends ConditionBase> = {
  t: TranslationFunction;
  /** {@link createPluginConfigStore}が生成した条件リストのatom */
  pluginConditionsAtom: WritableAtom<Condition[], [SetStateAction<Condition[]>], void>;
  /** {@link createPluginConfigStore}が生成した選択中条件IDのatom */
  // biome-ignore lint/suspicious/noExplicitAny: RESETシンボルを含むsetterシグネチャを緩く受け取るため
  selectedConditionIdAtom: WritableAtom<string | null, [any], void>;
  /** 新しい条件を生成する関数 */
  getNewCondition: () => Condition;
  /** 貼り付け時に条件が有効かどうかを検証する関数 */
  isPluginConditionMet: (condition: Condition) => boolean;
  /** 共通設定タブを表示するかどうか。既定値は`true` */
  commonTab?: boolean;
  /** 条件追加ボタンのラベル */
  appendButtonLabel?: string;
  /** 共通設定タブのラベル */
  commonTabLabel?: string;
  /** 各条件タブのラベルを描画するコンポーネント */
  labelComponent?: (params: { condition: Condition; index: number }) => ReactNode;
  /** 条件タブの右クリックメニューへ追加する項目 */
  contextMenuItems?: ConfigSidebarContextMenuItem<Condition>[];
  /** 条件削除時の追加ハンドラ */
  onConditionDelete?: (deletedId: string) => void;
};

export function ConfigSidebarBase<Condition extends ConditionBase>(
  props: ConfigSidebarPropsBase<Condition> & { notifier: PluginConfigNotifier }
) {
  const {
    t,
    pluginConditionsAtom,
    selectedConditionIdAtom,
    getNewCondition,
    isPluginConditionMet,
    commonTab = true,
    appendButtonLabel,
    commonTabLabel,
    labelComponent,
    contextMenuItems,
    notifier,
    onConditionDelete: onConditionDeleteProp,
  } = props;

  const [conditions, setConditions] = useAtom(pluginConditionsAtom);
  const [selectedConditionId, setSelectedConditionId] = useAtom(selectedConditionIdAtom);

  const defaultLabel = (params: { condition: Condition; index: number }) => {
    const { index } = params;
    return (
      <div>
        <div style={{ fontSize: 11, lineHeight: '16px', color: '#9ca3af' }}>
          {`${t('common.config.sidebar.tab.label')}${index + 1}`}
        </div>
        <div>{t('common.config.sidebar.tab.defaultLabel')}</div>
      </div>
    );
  };

  const onSelectedConditionChange = (condition: Condition | null) => {
    setSelectedConditionId(condition?.id ?? null);
  };

  const onConditionDelete = (deletedId: string) => {
    onConditionDeleteProp?.(deletedId);
    notifier.success(t('common.config.toast.onConditionDelete'));
  };

  return (
    <BundledSidebar
      conditions={conditions}
      setConditions={setConditions}
      getNewCondition={getNewCondition}
      labelComponent={labelComponent ?? defaultLabel}
      onSelectedConditionChange={onSelectedConditionChange}
      selectedConditionId={selectedConditionId}
      commonTab={commonTab}
      appendButtonLabel={appendButtonLabel}
      commonTabLabel={commonTabLabel}
      contextMenuItems={contextMenuItems}
      onConditionDelete={onConditionDelete}
      context={{
        onCopy: () => {
          notifier.success(t('common.config.sidebar.context.onCopy'));
        },
        onPaste: () => {
          notifier.success(t('common.config.sidebar.context.onPaste'));
          return null;
        },
        onPasteFailure: () => {
          notifier.error(t('common.config.sidebar.context.onPasteFailure'));
        },
        onPasteValidation: (condition) => isPluginConditionMet(condition),
        onPasteValidationError: () => {
          notifier.error(t('common.config.sidebar.context.onPasteFailure'));
        },
      }}
    />
  );
}
