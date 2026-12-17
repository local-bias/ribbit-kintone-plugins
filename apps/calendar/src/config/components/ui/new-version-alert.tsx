import { Alert, AlertTitle, Button } from '@mui/material';
import { URL_RELEASE_PAGE } from '@repo/constants';
import type { FC } from 'react';

const Component: FC = () => (
  <Alert severity='info'>
    <AlertTitle>新しいバージョンのプラグインが利用可能です</AlertTitle>
    <p>新しいバージョンのプラグインが公開されています</p>
    <p>ホームページよりプラグインをダウンロードし、インストールしてください。</p>
    <a href={URL_RELEASE_PAGE} target='_blank' rel='noopener noreferrer'>
      <Button color='primary' variant='contained'>
        プラグイン一覧へ
      </Button>
    </a>
  </Alert>
);

export const NewVersionAlert = Component;
