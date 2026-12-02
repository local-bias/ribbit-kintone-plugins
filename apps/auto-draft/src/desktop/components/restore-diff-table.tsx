import { useAtomValue } from 'jotai';
import { pendingDraftAtom } from '@/desktop/state';
import { t } from '@/lib/i18n';

export default function RestoreDiffTable() {
  const pending = useAtomValue(pendingDraftAtom);
  if (!pending) {
    return null;
  }

  if (pending.diffs.length === 0) {
    return (
      <div className='rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600'>
        {t('desktop.restore.diff.none')}
      </div>
    );
  }

  return (
    <div className='max-h-56 overflow-auto rounded-md border border-slate-200 bg-white'>
      <table className='w-full border-collapse text-left text-xs'>
        <thead className='sticky top-0 bg-slate-100 text-slate-600'>
          <tr>
            <th className='border-b border-slate-200 px-3 py-2 font-semibold'>
              {t('desktop.restore.diff.field')}
            </th>
            <th className='border-b border-slate-200 px-3 py-2 font-semibold'>
              {t('desktop.restore.diff.current')}
            </th>
            <th className='border-b border-slate-200 px-3 py-2 font-semibold'>
              {t('desktop.restore.diff.draft')}
            </th>
          </tr>
        </thead>
        <tbody className='divide-y divide-slate-100'>
          {pending.diffs.map((item) => (
            <tr key={item.fieldCode} className='align-top'>
              <td className='px-3 py-2 font-medium text-slate-800 whitespace-nowrap'>
                {item.label}
                {item.label !== item.fieldCode && (
                  <span className='ml-1 text-[11px] font-normal text-slate-400'>
                    ({item.fieldCode})
                  </span>
                )}
              </td>
              <td className='px-3 py-2 text-slate-500 break-words max-w-[220px]'>
                {item.currentPreview || (
                  <span className='italic text-slate-400'>{t('desktop.restore.diff.empty')}</span>
                )}
              </td>
              <td className='px-3 py-2 font-medium text-blue-700 break-words max-w-[220px]'>
                {item.draftPreview || (
                  <span className='italic text-slate-400'>{t('desktop.restore.diff.empty')}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
