import styled from '@emotion/styled';
import { isMobile } from '@konomi-app/kintone-utilities';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import { Pagination, Tooltip } from '@mui/material';
import { atom, useAtomValue, useSetAtom } from '@repo/jotai';
import { handlePaginationIndexChangeAtom, paginationChunkAtom } from '../../../states/pagination';
import {
  currentPaginationIndexAtom,
  paginationCountAtom,
  tableRowLengthAtom,
  unfilteredTableRowLengthAtom,
} from '../../../states/records';

const PaginationContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

const LocationText = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: #3c3c43;
  cursor: default;

  &:focus-visible {
    outline: 2px solid #3498db;
    outline-offset: 2px;
    border-radius: 4px;
  }

  .main-row {
    display: flex;
    align-items: baseline;
    gap: 5px;
    white-space: nowrap;
  }

  .filter-icon {
    align-self: center;
    font-size: 15px;
    color: #3498db;
  }

  .range {
    color: #1c1c1e;
  }

  .divider {
    color: #c4c4cc;
  }

  .total {
    color: #1c1c1e;
  }

  .total.is-filtered {
    color: #3498db;
  }

  .unfiltered-total {
    color: #8e8e93;
    font-size: 11px;
    font-weight: 400;
    white-space: nowrap;
  }
`;

const isPaginationShownAtom = atom((get) => {
  const size = get(tableRowLengthAtom);
  return size > 0;
});

function HeaderPagination() {
  const index = useAtomValue(currentPaginationIndexAtom);
  const count = useAtomValue(paginationCountAtom);
  const onChange = useSetAtom(handlePaginationIndexChangeAtom);
  return (
    <Pagination
      className='ribbit-pagination'
      count={count}
      page={index}
      color='primary'
      onChange={onChange}
    />
  );
}

const formatCount = (value: number): string => value.toLocaleString('ja-JP');

function PaginationDisplayText() {
  const size = useAtomValue(tableRowLengthAtom);
  const unfilteredSize = useAtomValue(unfilteredTableRowLengthAtom);
  const index = useAtomValue(currentPaginationIndexAtom);
  const chunkSize = useAtomValue(paginationChunkAtom);

  if (isMobile() || size === 0) {
    return null;
  }

  const from = (index - 1) * chunkSize + 1;
  const to = index * chunkSize > size ? size : index * chunkSize;
  // 検索テキスト・絞り込み条件によってレコードが除外されている場合のみ、
  // 「フィルタを除いた総数」を併記する
  const isFiltered = size !== unfilteredSize;

  if (!isFiltered) {
    return (
      <LocationText>
        <span className='main-row'>
          <span className='range'>
            {formatCount(from)}–{formatCount(to)}
          </span>
          <span className='divider'>/</span>
          <span className='total'>{formatCount(size)}件</span>
        </span>
      </LocationText>
    );
  }

  const filterSummary = `検索条件により ${formatCount(size)} 件に絞り込み中（絞り込み前は全 ${formatCount(unfilteredSize)} 件）`;

  return (
    <Tooltip title={filterSummary}>
      <LocationText tabIndex={0} aria-label={filterSummary}>
        <span className='main-row'>
          <FilterAltIcon className='filter-icon' />
          <span className='range'>
            {formatCount(from)}–{formatCount(to)}
          </span>
          <span className='divider'>/</span>
          <span className='total is-filtered'>{formatCount(size)}件</span>
        </span>
        <span className='unfiltered-total'>(全{formatCount(unfilteredSize)}件)</span>
      </LocationText>
    </Tooltip>
  );
}

export default function PaginationComponent() {
  const isShown = useAtomValue(isPaginationShownAtom);

  if (!isShown) {
    return null;
  }

  return (
    <PaginationContainer>
      <PaginationDisplayText />
      <HeaderPagination />
    </PaginationContainer>
  );
}
