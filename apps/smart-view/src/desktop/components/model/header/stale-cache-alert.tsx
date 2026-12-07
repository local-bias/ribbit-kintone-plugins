import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { Tooltip } from '@mui/material';
import { useAtomValue } from 'jotai';
import { cacheStaleAtom } from '@/desktop/states/cache';
import { t } from '@/lib/i18n';

export default function StaleCacheAlert() {
  const isStale = useAtomValue(cacheStaleAtom);

  if (!isStale) {
    return null;
  }

  return (
    <Tooltip title={t('desktop.recordCache.staleWarning')}>
      <WarningAmberIcon fontSize='small' sx={{ color: 'warning.main' }} />
    </Tooltip>
  );
}
