import { css } from '@emotion/css';
import { CloudOff } from '@mui/icons-material';
import { Skeleton } from '@mui/material';
import { useAtomValue, useSetAtom } from '@repo/jotai';
import { type FC, Suspense, useDeferredValue } from 'react';
import { focusedRowIndexAtom } from '@/desktop/embedding-lookup-button/states/dialog';
import { handleLookupDialogRowClickAtom } from '@/desktop/embedding-lookup-button/states/lookup';
import { alreadyCacheAtom, cacheErrorAtom, pluginConditionAtom } from '../../../states';
import { displayingRecordsAtom } from '../../../states/records';
import { useAttachmentProps } from '../../attachment-context';
import Cell from './cell';
import Empty from './empty';
import Layout from './layout';
import TableHeader from './table-header';

const CacheError = () => {
  const attachmentProps = useAttachmentProps();
  const cacheError = useAtomValue(cacheErrorAtom(attachmentProps.conditionId));
  return (
    <div
      className={css`
        svg {
          width: 210px;
          height: 210px;
          color: #d1d5db;
        }
        small {
          display: block;
          font-size: 14px;
          font-weight: 500;
          color: #d1d5db;
        }
        display: grid;
        place-items: center;
        font-size: 24px;
        font-weight: bold;
        color: #9ca3af;
        padding: 64px;
      `}
    >
      <div>
        <CloudOff strokeWidth={1} />
      </div>
      <div>レコード情報を取得できませんでした</div>
      <small>{cacheError}</small>
    </div>
  );
};

const DialogTableComponent: FC = () => {
  const attachmentProps = useAttachmentProps();
  const condition = useAtomValue(pluginConditionAtom(attachmentProps.conditionId));
  const rawRecords = useAtomValue(displayingRecordsAtom(attachmentProps));
  const focusedRowIndex = useAtomValue(focusedRowIndexAtom(attachmentProps));
  const records = useDeferredValue(rawRecords);
  const hasCached = useAtomValue(alreadyCacheAtom(attachmentProps.conditionId));
  const onRowClick = useSetAtom(handleLookupDialogRowClickAtom(attachmentProps));

  if (!records.length && hasCached) {
    return <Empty />;
  }

  return (
    <table>
      <TableHeader />
      <tbody>
        {!records.length && !hasCached && (
          <tr>
            {condition.displayFields.map((_, j) => (
              <td key={j}>
                <Skeleton variant='text' />
              </td>
            ))}
          </tr>
        )}
        {!!records.length && (
          <>
            {records.map((record, i) => (
              <tr
                key={i}
                onClick={() => onRowClick(record)}
                data-focused={focusedRowIndex === i ? '' : undefined}
              >
                {condition.displayFields.map((field, j) => (
                  <td key={j}>
                    <Cell field={record[field.fieldCode]} />
                  </td>
                ))}
              </tr>
            ))}
          </>
        )}
      </tbody>
    </table>
  );
};

const DialogTableContainer: FC = () => {
  const attachmentProps = useAttachmentProps();
  const cacheError = useAtomValue(cacheErrorAtom(attachmentProps.conditionId));

  if (cacheError) {
    return <CacheError />;
  }

  return (
    <Layout>
      <Suspense fallback={<Skeleton variant='rectangular' width='100%' height={300} />}>
        <DialogTableComponent />
      </Suspense>
    </Layout>
  );
};

export default DialogTableContainer;
