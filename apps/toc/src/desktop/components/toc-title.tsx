import { useAtomValue } from 'jotai';
import { TableOfContents } from 'lucide-react';
import { pluginConfigAtom } from '@/desktop/state';
import { TOCTitleContainer } from './toc-components';

export default function TOCTitle() {
  const { common } = useAtomValue(pluginConfigAtom);

  return (
    <TOCTitleContainer>
      <TableOfContents />
      {common.tocTitle}
    </TOCTitleContainer>
  );
}
