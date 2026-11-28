import { useAtomValue } from '@repo/jotai';
import { useRef } from 'react';
import { smartViewDesktopEdition } from '#edition-desktop';
import { formatCssAtom } from '@/desktop/states/format-styles';
import {
  effectiveFrozenFieldCountAtom,
  isActionCellShownAtom,
  pluginConditionAtom,
  resolvedTableColumnsAtom,
} from '../../../states/plugin';
import RecordTableBody from './body';
import RecordTableHead from './head';
import { MyTable } from './layout';
import { useFrozenColumnOffsets } from './use-frozen-column-offsets';

const { InlineCellEditor } = smartViewDesktopEdition;

function FormatStyleInjector() {
  const css = useAtomValue(formatCssAtom);
  if (!css) {
    return null;
  }
  return <style>{css}</style>;
}

export default function RecordTable() {
  const condition = useAtomValue(pluginConditionAtom);
  const isActionCellShown = useAtomValue(isActionCellShownAtom);
  const viewFields = useAtomValue(resolvedTableColumnsAtom);
  const frozenFieldCount = useAtomValue(effectiveFrozenFieldCountAtom);
  const tableRef = useRef<HTMLTableElement>(null);

  useFrozenColumnOffsets(tableRef, frozenFieldCount);

  return (
    <>
      <FormatStyleInjector />
      <MyTable
        ref={tableRef}
        condition={condition}
        viewFields={viewFields}
        isActionCellHidden={!isActionCellShown}
        frozenFieldCount={frozenFieldCount}
      >
        <RecordTableHead />
        <RecordTableBody />
      </MyTable>
      <InlineCellEditor />
    </>
  );
}
