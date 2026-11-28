import { css } from '@emotion/css';
import { Tooltip } from '@mui/material';
import { useAtomValue } from '@repo/jotai';
import type { FC } from 'react';
import { useAttachmentProps } from './components/attachment-context';
import { cacheStaleAtom } from './states';

const StaleCacheAlert: FC = () => {
  const { conditionId } = useAttachmentProps();
  const isStale = useAtomValue(cacheStaleAtom(conditionId));

  if (!isStale) {
    return null;
  }

  return (
    <div
      className={css`
        box-sizing: border-box;
        position: absolute;
        top: 16px;
        right: 64px;
        border-radius: 9999px;
        background-color: #fef3c7;
        padding: 4px;
      `}
    >
      <Tooltip title='最新の情報を取得できなかったため、表示内容が古い可能性があります。'>
        <div>⚠️</div>
      </Tooltip>
    </div>
  );
};

export default StaleCacheAlert;
