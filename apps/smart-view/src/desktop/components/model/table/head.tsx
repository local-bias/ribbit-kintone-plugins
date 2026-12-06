import styled from '@emotion/styled';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import ArrowDropUpIcon from '@mui/icons-material/ArrowDropUp';
import { Skeleton } from '@mui/material';
import { useAtomValue, useSetAtom } from 'jotai';
import { Suspense } from 'react';
import { smartViewEdition } from '#edition';
import { handleHeaderCellClickAtom, headerCellsAtom } from '../../../states/header-cells';
import { errorAtom, isActionCellShownAtom, pluginConditionAtom } from '../../../states/plugin';
import { sortingAtom } from '../../../states/sorting';
import { SORTABLE_FIELDS } from '../../../static';
import { hasCustomWidth } from './column-width';
import { HeaderTooltip, useIndexTooltipApi } from './header-tooltip';
import { MyTableHead } from './layout';

const ActionsHeaderCell = styled.th`
  z-index: 20 !important;
  position: sticky;
  right: 0;
  border-left: 1px solid var(--ribbit-svp-table-border-color, #0002);
`;

function RecordTableHeaderComponent() {
  const cells = useAtomValue(headerCellsAtom);
  const sorting = useAtomValue(sortingAtom);
  const condition = useAtomValue(pluginConditionAtom);
  const onCellClick = useSetAtom(handleHeaderCellClickAtom);
  const isActionCellShown = useAtomValue(isActionCellShownAtom);
  const tooltipApi = useIndexTooltipApi();

  const sortable = smartViewEdition.features.sortable && !!condition?.isSortable;

  return (
    <>
      {cells.map(({ fieldCode, label, width, property, joinConditionId }, i) => {
        const isSortable = sortable && !!property && SORTABLE_FIELDS.includes(property.type);
        const isActiveSort =
          sorting.field === property?.code && sorting.joinConditionId === joinConditionId;
        const customWidth = hasCustomWidth(width);
        return (
          <th
            key={i}
            className={isSortable ? 'sortable' : ''}
            data-custom-width={customWidth ? '' : undefined}
            title={customWidth ? label : undefined}
            onClick={
              isSortable ? () => onCellClick({ label, property, joinConditionId }) : () => null
            }
          >
            <span className='header-label'>{label}</span>
            {tooltipApi && !joinConditionId && (
              <HeaderTooltip api={tooltipApi} fieldCode={fieldCode} />
            )}
            {!isActiveSort ? (
              ''
            ) : sorting.order === 'desc' ? (
              <ArrowDropDownIcon color='primary' />
            ) : (
              <ArrowDropUpIcon color='primary' />
            )}
          </th>
        );
      })}
      {isActionCellShown && <ActionsHeaderCell />}
    </>
  );
}

function RecordTableHeaderPlaceholder() {
  const condition = useAtomValue(pluginConditionAtom);

  const showsActionCell =
    (smartViewEdition.features.edit && condition?.isEditable) ||
    (smartViewEdition.features.delete && condition?.isDeletable);

  let colCount = condition?.viewFields.length ?? 6;
  if (showsActionCell) {
    colCount++;
  }

  return (
    <>
      {new Array(colCount).fill('').map((_, i) => (
        <th key={i}>
          <Skeleton variant='text' />
        </th>
      ))}
    </>
  );
}

export default function RecordTableHead() {
  const error = useAtomValue(errorAtom);

  if (error) {
    return null;
  }

  return (
    <MyTableHead sticky={48}>
      <tr>
        <th></th>
        <Suspense fallback={<RecordTableHeaderPlaceholder />}>
          <RecordTableHeaderComponent />
        </Suspense>
      </tr>
    </MyTableHead>
  );
}
