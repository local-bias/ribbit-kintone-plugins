import DensityMediumIcon from '@mui/icons-material/DensityMedium';
import DensitySmallIcon from '@mui/icons-material/DensitySmall';
import { Button, ButtonGroup, Tooltip } from '@mui/material';
import { useAtomValue, useSetAtom } from '@repo/jotai';
import type { ReactNode } from 'react';
import {
  handleTableDensityChangeAtom,
  pluginConditionAtom,
  tableDensityAtom,
  viewTypeAtom,
} from '@/desktop/states/plugin';
import { t } from '@/lib/i18n';
import type { PluginTableDensity } from '@/schema/plugin-config';

const TABLE_DENSITIES = [
  {
    value: 'default',
    icon: <DensityMediumIcon />,
    label: t('desktop.app.tableDensity.default'),
  },
  {
    value: 'compact',
    icon: <DensitySmallIcon />,
    label: t('desktop.app.tableDensity.compact'),
  },
] satisfies { value: PluginTableDensity; icon: ReactNode; label: string }[];

function TableDensityToggleComponent() {
  const tableDensity = useAtomValue(tableDensityAtom);
  const onChange = useSetAtom(handleTableDensityChangeAtom);

  return (
    <ButtonGroup aria-label={t('desktop.app.tableDensity.label')}>
      {TABLE_DENSITIES.map(({ value, icon, label }) => (
        <Tooltip key={value} title={label}>
          <span>
            <Button
              aria-label={label}
              onClick={() => onChange(value)}
              disabled={tableDensity === value}
            >
              {icon}
            </Button>
          </span>
        </Tooltip>
      ))}
    </ButtonGroup>
  );
}

export default function TableDensityToggle() {
  const condition = useAtomValue(pluginConditionAtom);
  const viewType = useAtomValue(viewTypeAtom);

  if (!condition?.isTableDensityControlShown || viewType !== 'table') {
    return null;
  }
  return <TableDensityToggleComponent />;
}
