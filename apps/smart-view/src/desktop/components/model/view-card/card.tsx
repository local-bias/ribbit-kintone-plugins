import styled from '@emotion/styled';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { Card, IconButton, Tooltip } from '@mui/material';
import { useAtomValue } from 'jotai';
import { smartViewEdition } from '#edition';
import { smartViewDesktopEdition } from '#edition-desktop';
import { useRecordNavigationDetailLink } from '@/desktop/hooks/use-record-navigation-detail-link';
import {
  cardImageFieldCodeAtom,
  cardViewFieldsAtom,
  pluginConditionAtom,
} from '@/desktop/states/plugin';
import type { TableRow } from '@/desktop/static';
import { getQueryString } from '@/lib/cybozu';
import { getRecordId } from '@/lib/kintone';
import { DocumentIcon } from '../../ui/document-icon';
import ViewCardField from './field';
import ViewCardImage from './image';

const { ViewCardCellActions } = smartViewDesktopEdition;

type FileInfo = kintoneAPI.field.File['value'][number];

type Props = {
  record: TableRow;
  className?: string;
};

function ViewCardComponent({ className, record }: Props) {
  const condition = useAtomValue(pluginConditionAtom)!;
  const imageFieldCode = useAtomValue(cardImageFieldCodeAtom);
  const viewFields = useAtomValue(cardViewFieldsAtom) ?? [];
  const recordId = getRecordId(record.record);
  const detailLink = useRecordNavigationDetailLink({
    condition,
    queryString: getQueryString(),
    recordId,
  });

  const showActionCell =
    (smartViewEdition.features.edit && condition.isEditable) ||
    (smartViewEdition.features.delete && condition.isDeletable);

  const files = imageFieldCode ? ((record.record[imageFieldCode]?.value as FileInfo[]) ?? []) : [];

  let image: FileInfo | null = null;

  for (const file of files) {
    if (/^image\//.test(file.contentType)) {
      image = file;
      break;
    }
  }

  return (
    <Card className={className}>
      <ViewCardImage file={image} />
      <div className='🐸right'>
        <div className='🐸fields'>
          {viewFields.map((field) => {
            if (field.joinConditionId) {
              const joinedRecords = record.joined[field.joinConditionId];
              if (!joinedRecords?.length) {
                return null;
              }
              if (field.isMultipleJoinRows) {
                const joinedFields: { key: string; field: kintoneAPI.Field }[] = [];
                for (let i = 0; i < joinedRecords.length; i++) {
                  const r = joinedRecords[i];
                  const targetField = r?.[field.fieldCode];
                  if (r && targetField) {
                    joinedFields.push({
                      key: getRecordId(r) || `joined-${i}`,
                      field: targetField,
                    });
                  }
                }
                if (!joinedFields.length) {
                  return null;
                }
                return (
                  <ViewCardField key={field.id} fields={joinedFields} fieldCode={field.fieldCode} />
                );
              }
              const f = joinedRecords[0]?.[field.fieldCode];
              if (!f) {
                return null;
              }
              return <ViewCardField key={field.id} field={f} fieldCode={field.fieldCode} />;
            }
            return (
              <ViewCardField
                key={field.id}
                field={record.record[field.fieldCode]}
                fieldCode={field.fieldCode}
              />
            );
          })}
        </div>
        <div className='🐸actions'>
          <a {...detailLink} {...(condition.isOpenInNewTab ? { target: '_blank' } : {})}>
            <Tooltip title='レコード詳細'>
              <IconButton>
                <DocumentIcon className='rad:w-5 rad:h-5' />
              </IconButton>
            </Tooltip>
          </a>
          {showActionCell && <ViewCardCellActions recordId={recordId} tableRow={record} />}
        </div>
      </div>
    </Card>
  );
}

export default function ViewCard(props: Props) {
  return <Container {...props} />;
}

const Container = styled(ViewCardComponent)`
  overflow: hidden;
  display: grid;
  grid-template-columns: 1fr 2fr;
  height: 100%;

  .🐸right {
    display: grid;
    grid-template-rows: 1fr auto;
    gap: 16px;
    padding: 16px;
  }

  .🐸fields {
    display: grid;
    gap: 8px;
  }

  .🐸actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
  }
`;
