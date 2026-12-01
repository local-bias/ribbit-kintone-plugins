import { useAtomValue } from 'jotai';
import TOC from '@/desktop/components/toc';
import { SidebarContentWrapper } from '@/desktop/components/toc-components';
import TOCTitle from '@/desktop/components/toc-title';
import { sidebarSelectedAtom } from '@/desktop/state';

export default function SidebarContent() {
  const selected = useAtomValue(sidebarSelectedAtom);

  if (!selected) {
    return null;
  }

  return (
    <SidebarContentWrapper>
      <TOCTitle />
      <TOC />
    </SidebarContentWrapper>
  );
}
