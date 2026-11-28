import styled from '@emotion/styled';
import GetAppIcon from '@mui/icons-material/GetApp';
import { Button, Tooltip } from '@mui/material';
import type { FC } from 'react';
import { t } from '@/lib/i18n';

function CsvDownloadButtonComponent({ className }: { className?: string }) {
  return (
    <Tooltip title={t('desktop.app.tooltip.csvExport')}>
      <Button
        {...{ className }}
        variant='contained'
        color='inherit'
        disabled
        endIcon={<GetAppIcon />}
      >
        CSV
      </Button>
    </Tooltip>
  );
}

const StyledCsvDownloadButtonComponent = styled(CsvDownloadButtonComponent)`
  height: 40px;
  font-size: 13px;
  background-color: #fff;
  color: #555;
  box-shadow: 0 2px 3px -1px #0004;
`;

export const CsvDownloadButtonOss: FC = () => <StyledCsvDownloadButtonComponent />;
