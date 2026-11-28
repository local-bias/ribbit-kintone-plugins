import styled from '@emotion/styled';
import { isMobile } from '@konomi-app/kintone-utilities';
import { Button } from '@mui/material';
import { useAtomValue, useSetAtom } from '@repo/jotai';
import type { FC, FCX } from 'react';
import { t } from '@/lib/i18n';
import { loadingAtom } from '../states';
import { isMobileAtom } from '../states/kintone';
import { handleLookupAtom, handleLookupClearAtom } from '../states/lookup';
import { useAttachmentProps, useConditionId } from './attachment-context';

type Props = {};

const LookupButtonComponent: FCX<Props> = ({ className }) => {
  const isMobile = useAtomValue(isMobileAtom);
  const attachmentProps = useAttachmentProps();
  const conditionId = useConditionId();
  const loading = useAtomValue(loadingAtom(conditionId));
  const lookup = useSetAtom(handleLookupAtom(attachmentProps));
  const clear = useSetAtom(handleLookupClearAtom(attachmentProps));

  return (
    <div className={className}>
      <Button
        color='primary'
        size={isMobile ? 'large' : 'medium'}
        variant={isMobile ? 'contained' : 'text'}
        onClick={lookup}
        loading={loading}
        sx={{
          fontSize: isMobile ? '14px' : undefined,
        }}
      >
        {t('common.get')}
      </Button>
      <Button
        color='primary'
        size={isMobile ? 'large' : 'medium'}
        variant={isMobile ? 'contained' : 'text'}
        onClick={clear}
        disabled={loading}
        sx={{
          fontSize: isMobile ? '14px' : undefined,
          width: isMobile ? '100%' : undefined,
        }}
      >
        {t('common.clear')}
      </Button>
    </div>
  );
};

const StyledLookupButtonComponent = styled(LookupButtonComponent)`
  display: flex;

  ${
    isMobile() &&
    `
    width: 100%;
    gap: 4px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  `
  };

  & > div {
    position: relative;

    & > .circle {
      position: absolute;
      top: 50%;
      left: 50%;
      margin: -12px 0 0 -12px;
    }
  }
`;

const LookupButtonContainer: FC = () => {
  return <StyledLookupButtonComponent />;
};

export default LookupButtonContainer;
