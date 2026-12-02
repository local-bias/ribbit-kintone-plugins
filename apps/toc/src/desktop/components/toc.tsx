import { useAtomValue } from 'jotai';
import { scrollToHeading } from '@/desktop/actions';
import { activeHeadingIdAtom, visibleTocHeadingsAtom } from '@/desktop/state';
import { TOCContainer, TOCItem } from './toc-components';

export default function TOC() {
  const headings = useAtomValue(visibleTocHeadingsAtom);
  const activeHeadingId = useAtomValue(activeHeadingIdAtom);

  return (
    <TOCContainer>
      {headings.map((heading) => (
        <TOCItem
          key={heading.id}
          className='ribbit-toc-heading'
          data-heading-id={heading.id}
          onClick={() => scrollToHeading(heading.id)}
          $color={heading.color}
          $active={activeHeadingId === heading.id}
          $level={heading.level}
        >
          {heading.label}
        </TOCItem>
      ))}
    </TOCContainer>
  );
}
