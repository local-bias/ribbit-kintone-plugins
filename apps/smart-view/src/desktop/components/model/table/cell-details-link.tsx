import { useAtomValue } from '@repo/jotai';
import { useRecordNavigationDetailLink } from '@/desktop/hooks/use-record-navigation-detail-link';
import { pluginConditionAtom } from '@/desktop/states/plugin';
import { getQueryString } from '@/lib/cybozu';
import { DocumentIcon } from '../../ui/document-icon';

type Props = Readonly<{ recordId: string }>;

export default function TableCellDetailsLink({ recordId }: Props) {
  const condition = useAtomValue(pluginConditionAtom)!;

  const queryString = getQueryString();
  const detailLink = useRecordNavigationDetailLink({ condition, queryString, recordId });

  return (
    <a {...detailLink} {...(condition.isOpenInNewTab ? { target: '_blank' } : {})}>
      <DocumentIcon />
    </a>
  );
}
