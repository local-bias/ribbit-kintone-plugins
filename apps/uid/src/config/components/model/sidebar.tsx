import styled from '@emotion/styled';
import { ConfigSidebar } from '@repo/plugin/react';
import { useAtomValue } from 'jotai';
import { type FC, Suspense, useCallback } from 'react';
import { appFieldsAtom } from '@/config/states/kintone';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, isPluginConditionMet, type PluginCondition } from '@/lib/plugin';

const LabelRoot = styled.div``;

const LabelIndex = styled.div`
  font-size: 11px;
  line-height: 16px;
  color: #9ca3af;
`;

const LabelText = styled.div`
  font-size: 14px;
  line-height: 20px;
  color: #4b5563;
`;

const AwaitedLabel: FC<{ condition: PluginCondition }> = ({ condition }) => {
  const views = useAtomValue(appFieldsAtom);
  const found = views.find((view) => view.code === condition.fieldCode);
  return <>{`${(found?.label ?? condition.fieldCode) || '未設定'}`}</>;
};

const Label: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => {
  return (
    <LabelRoot>
      <LabelIndex>設定{index + 1}</LabelIndex>
      <LabelText>
        <Suspense fallback={<>{condition.fieldCode}</>}>
          <AwaitedLabel condition={condition} />
        </Suspense>
      </LabelText>
    </LabelRoot>
  );
};

const Sidebar: FC = () => {
  const label = useCallback(
    (params: { condition: PluginCondition; index: number }) => <Label {...params} />,
    []
  );

  return (
    <ConfigSidebar
      t={t}
      pluginConditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      isPluginConditionMet={isPluginConditionMet}
      commonTab={false}
      labelComponent={label}
    />
  );
};

export default Sidebar;
