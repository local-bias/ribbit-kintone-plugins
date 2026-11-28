import styled from '@emotion/styled';
import { getCurrentRecord, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { Fab } from '@mui/material';
import { Provider, useAtomValue } from '@repo/jotai';
import JsonView from '@uiw/react-json-view';
import { type FC, memo, useEffect, useMemo, useState } from 'react';
import { store } from '@/lib/store';
import type { PluginCondition } from '@/schema/plugin-config';
import type { AttachmentProps } from '../embedding-lookup-button/app';
import {
  alreadyCacheAtom,
  isRecordCacheEnabledAtom,
  searchInputAtom,
} from '../embedding-lookup-button/states';
import { isDialogShownAtom } from '../embedding-lookup-button/states/dialog';
import { srcAllHandledRecordsAtom } from '../embedding-lookup-button/states/records';
import {
  isAlreadyLookupedAtom,
  isCacheStartedAtom,
  pluginConfigAtom,
  valueAtLookupAtom,
  valueAtStartAtom,
} from '../states';

const Container = styled.div`
  position: fixed;
  right: 0;
  top: 0;
  z-index: 40;
  background-color: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(4px);
  color: #1f2937;
  padding: 1rem;
  overflow: auto;
  height: 100vh;
  transition: all 0.3s;
  opacity: 1;

  &.hidden {
    opacity: 0;
    pointer-events: none;
  }

  --w-rjv-background-color: transparent;
`;

const ContentBox = styled.div`
  box-sizing: border-box;
  padding: 1rem;
  overflow: auto;
`;

const Title = styled.div`
  margin-bottom: 1rem;
  font-size: 0.875rem;
  color: #166534;
  font-weight: bold;
`;

const SubTitle = styled.span`
  font-size: 0.75rem;
`;

const StyledFab = styled(Fab)`
  position: fixed;
  right: 0.75rem;
  bottom: 0.75rem;
  z-index: 50;
`;

const Attachment: FC<AttachmentProps> = memo((props) => {
  const valueAtStart = useAtomValue(valueAtStartAtom(props));
  const valueAtLookup = useAtomValue(valueAtLookupAtom(props));
  const isDialogShown = useAtomValue(isDialogShownAtom(props));
  const isAlreadyLookuped = useAtomValue(isAlreadyLookupedAtom(props));
  const searchInput = useAtomValue(searchInputAtom(props));

  return (
    <JsonView
      value={{
        ...props,
        値: {
          開始時: valueAtStart,
          ルックアップ時: valueAtLookup,
        },
        isDialogShown,
        isAlreadyLookuped,
        ダイアログ: {
          入力値: searchInput,
        },
      }}
    />
  );
});

const SubtableMode: FC<{ condition: PluginCondition }> = ({ condition }) => {
  const [record, setRecord] = useState<kintoneAPI.RecordData | null>(null);

  useEffect(() => {
    const current = getCurrentRecord();
    if (current?.record) {
      setRecord(current.record);
    }
  }, []);

  if (!record) {
    return null;
  }

  const subtable = record[condition.dstSubtableFieldCode] as kintoneAPI.field.Subtable;

  return (
    <div>
      {subtable.value.map((_, i) => (
        <Attachment key={i} conditionId={condition.id} rowIndex={i} />
      ))}
    </div>
  );
};

const SingleTypeCondition: FC<{ condition: PluginCondition }> = ({ condition }) => {
  return <Attachment conditionId={condition.id} />;
};

const Condition: FC<{ condition: PluginCondition }> = ({ condition }) => {
  const id = useMemo(() => condition.id, [condition.id]);
  const isRecordCacheComplete = useAtomValue(alreadyCacheAtom(id));
  const allSrcRecords = useAtomValue(srcAllHandledRecordsAtom(id));
  const isRecordCacheEnabled = useAtomValue(isRecordCacheEnabledAtom(id));
  const isCacheStarted = useAtomValue(isCacheStartedAtom(id));

  return (
    <div>
      <details>
        <summary>
          {condition.id}({condition.type})
        </summary>
        <JsonView
          value={{
            キャッシュ: {
              設定: isRecordCacheEnabled ? '有効' : '無効',
              ステータス: isRecordCacheComplete ? '完了' : isCacheStarted ? '開始' : '開始前',
              件数: allSrcRecords.length,
            },
          }}
        />
        {condition.type === 'single' ? (
          <SingleTypeCondition condition={condition} />
        ) : (
          <SubtableMode condition={condition} />
        )}
      </details>
    </div>
  );
};

const DebugContent: FC = memo(() => {
  const pluginConfig = useAtomValue(pluginConfigAtom);
  return (
    <div>
      {pluginConfig.conditions.map((condition) => (
        <Condition key={condition.id} condition={condition} />
      ))}
    </div>
  );
});

const DebugContainer: FC = () => {
  const [shown, setShown] = useState(false);

  const onButtonClick = () => {
    setShown((prev) => !prev);
  };

  return (
    <Provider store={store}>
      <div className='🐸'>
        <Container className={!shown ? 'hidden' : ''}>
          <ContentBox>
            <Title>
              Plugin Debug Menu
              <SubTitle>(Not displayed in production)</SubTitle>
            </Title>
            {shown && <DebugContent />}
          </ContentBox>
        </Container>
        <StyledFab onClick={onButtonClick} color='warning' size='small'>
          🐛
        </StyledFab>
      </div>
    </Provider>
  );
};

export default DebugContainer;
