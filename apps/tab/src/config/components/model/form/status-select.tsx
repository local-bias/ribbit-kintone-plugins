import { Alert, MultiStatusCombobox } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { useMemo } from 'react';
import { currentAppStatusNamesAtom } from '@/config/states/kintone';
import { statusesAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';

/** プロセス管理のステータスによる表示条件を編集します */
export function StatusSelect() {
  const statusNames = useAtomValue(currentAppStatusNamesAtom);
  const [statuses, setStatuses] = useAtom(statusesAtom);

  const statusEntities = useMemo(() => {
    const names = [...statusNames];
    for (const current of statuses) {
      if (!names.includes(current)) {
        names.push(current);
      }
    }
    return names.map((name, index) => ({ name, index }));
  }, [statusNames, statuses]);

  if (statusNames.length === 0) {
    return (
      <div className='w-fit'>
        <Alert tone='info' compact>
          {t('config.condition.statuses.disabled')}
        </Alert>
      </div>
    );
  }

  return (
    <MultiStatusCombobox
      label={t('config.condition.statuses.label')}
      statuses={statusEntities}
      values={statuses}
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      placeholder={t('config.condition.statuses.label')}
      labels={{ noOptions: t('config.condition.statuses.disabled') }}
      width='lg'
      onChange={(nextNames) => setStatuses(nextNames)}
    />
  );
}
