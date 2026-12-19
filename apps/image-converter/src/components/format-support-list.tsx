import { Badge } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { formatSupportListAtom } from '@/lib/global-states';

export default function FormatSupportList() {
  const supportList = useAtomValue(formatSupportListAtom);
  return (
    <div className='inline-grid grid-cols-2 items-center gap-x-4 gap-y-2 text-xs text-fg'>
      {supportList.map((item) => (
        <div key={item.format} className='contents'>
          <div className='font-medium text-fg-body'>{item.format}</div>
          <div className='justify-self-start'>
            <Badge tone={item.supported ? 'success' : 'destructive'}>
              {item.supported ? 'サポート' : '非サポート'}
            </Badge>
          </div>
        </div>
      ))}
    </div>
  );
}
