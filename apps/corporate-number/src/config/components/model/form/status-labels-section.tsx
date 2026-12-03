import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Button,
  TextField,
  Typography,
} from '@mui/material';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { atom, useAtom, useSetAtom } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { createDefaultStatusLabels, type StatusLabels } from '@/schema/plugin-config';

const statusLabelsAtom = getConditionPropertyAtom('statusLabels');

const statusLabelAtomCache = new Map<
  keyof StatusLabels,
  ReturnType<typeof createStatusLabelAtom>
>();

function createStatusLabelAtom(key: keyof StatusLabels) {
  return atom(
    (get) => get(statusLabelsAtom)[key],
    (get, set, nextValue: string) => {
      const current = get(statusLabelsAtom);
      if (current[key] === nextValue) {
        return;
      }
      set(statusLabelsAtom, { ...current, [key]: nextValue });
    }
  );
}

function getStatusLabelAtom(key: keyof StatusLabels) {
  let cached = statusLabelAtomCache.get(key);
  if (!cached) {
    cached = createStatusLabelAtom(key);
    statusLabelAtomCache.set(key, cached);
  }
  return cached;
}

const STATUS_LABEL_ITEMS: Array<{ key: keyof StatusLabels; label: string }> = [
  { key: 'invoiceValid', label: 'インボイス: 有効（登録済）' },
  { key: 'invoiceUnregistered', label: 'インボイス: 未登録' },
  { key: 'invoiceScheduled', label: 'インボイス: 登録予定（未来日）' },
  { key: 'invoiceDisposed', label: 'インボイス: 登録取消済' },
  { key: 'invoiceDisposalScheduled', label: 'インボイス: 登録取消予定（未来日）' },
  { key: 'invoiceExpired', label: 'インボイス: 登録失効済' },
  { key: 'invoiceExpiryScheduled', label: 'インボイス: 登録失効予定（未来日）' },
  { key: 'corporationActive', label: '法人ステータス: 存続中' },
  { key: 'corporationClosed', label: '法人ステータス: 登記閉鎖済' },
  { key: 'entityCorporation', label: '人格区分: 法人' },
  { key: 'entityIndividual', label: '人格区分: 個人事業者' },
];

const StatusLabelInput: FC<{ itemKey: keyof StatusLabels; label: string }> = ({
  itemKey,
  label,
}) => {
  const [value, setValue] = useAtom(getStatusLabelAtom(itemKey));

  return (
    <TextField
      label={label}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      size='small'
      fullWidth
    />
  );
};

export const StatusLabelsSection: FC = () => {
  const setStatusLabels = useSetAtom(statusLabelsAtom);

  const handleReset = () => {
    setStatusLabels(createDefaultStatusLabels());
  };

  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.condition.section.statusLabels')}</PluginFormTitle>
      <PluginFormDescription last>
        {t('config.condition.description.statusLabels')}
      </PluginFormDescription>

      <Accordion variant='outlined' sx={{ maxWidth: 896 }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Typography fontWeight={600} variant='body2'>
            出力ラベル一覧を編集する（全 {STATUS_LABEL_ITEMS.length} 項目）
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
            {STATUS_LABEL_ITEMS.map((item) => (
              <StatusLabelInput key={item.key} itemKey={item.key} label={item.label} />
            ))}
          </div>
          <div className='mt-4'>
            <Button
              variant='text'
              size='small'
              startIcon={<RestartAltIcon />}
              onClick={handleReset}
            >
              {t('config.condition.statusLabels.reset')}
            </Button>
          </div>
        </AccordionDetails>
      </Accordion>
    </PluginFormSection>
  );
};
