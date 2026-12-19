import styled from '@emotion/styled';
import { Alert, AlertTitle, Button } from '@mui/material';
import { getPluginUpdateNoticeLabels, resolvePluginReleasePageUrl } from '@repo/utils';
import type { FC } from 'react';
import { usePluginConfig } from '../../hooks';

type Props = {
  className?: string;
  currentVersion: string;
  latestVersion: string;
};

const NewVersionAlert: FC<Props> = ({ className, currentVersion, latestVersion }) => {
  const { config } = usePluginConfig();
  const url = resolvePluginReleasePageUrl(config);
  const labels = getPluginUpdateNoticeLabels({ currentVersion, latestVersion });

  return (
    <Alert severity='info' className={className}>
      <AlertTitle>{labels.title}</AlertTitle>
      <div>{labels.description}</div>
      <div className='action'>
        <Button
          component='a'
          href={url}
          target='_blank'
          rel='noopener noreferrer'
          color='primary'
          variant='contained'
          size='small'
        >
          {labels.actionLabel}
        </Button>
      </div>
    </Alert>
  );
};

const StyledNewVersionAlert = styled(NewVersionAlert)`
  margin-bottom: 16px;

  .action {
    margin-top: 12px;
  }
`;

export default StyledNewVersionAlert;
