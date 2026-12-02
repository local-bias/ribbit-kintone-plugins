import styled from '@emotion/styled';
import { useAtomValue } from 'jotai';
import TOC from '@/desktop/components/toc';
import { SidebarContentWrapper } from '@/desktop/components/toc-components';
import TOCTitle from '@/desktop/components/toc-title';
import { sidebarSelectedAtom, visibleTocHeadingsAtom } from '@/desktop/state';

const EmptyMessage = styled.p`
  margin: 0;
  padding: 16px;
  font-size: 12px;
  color: color-mix(in oklab, var(--🐸foreground, #333) 60%, transparent);
`;

export default function SidebarContent() {
  const selected = useAtomValue(sidebarSelectedAtom);
  const visibleHeadings = useAtomValue(visibleTocHeadingsAtom);

  if (!selected) {
    return null;
  }

  return (
    <SidebarContentWrapper data-ribbit-toc-root='true'>
      <TOCTitle />
      {visibleHeadings.length > 0 ? (
        <TOC />
      ) : (
        <EmptyMessage>現在表示されている見出しはありません</EmptyMessage>
      )}
    </SidebarContentWrapper>
  );
}
