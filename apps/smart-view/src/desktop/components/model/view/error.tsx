import styled from '@emotion/styled';
import { Button } from '@mui/material';
import { useAtomValue } from '@repo/jotai';
import { WindIcon } from '@/lib/components/wind';
import { t } from '@/lib/i18n';
import { errorAtom } from '../../../states/plugin';

/**
 * 一覧の絞り込み条件に、削除済みのユーザー・グループ・組織が残っている場合(GAIA_IL42)の案内
 *
 * kintone標準の一覧ではエラーにならず、REST API経由の取得時のみ失敗するため、
 * 利用者が原因に気づけるよう対処手順まで明示する
 */
function InvalidFilterEntityGuide() {
  return (
    <div className='guide'>
      <h3>{t('desktop.error.invalidFilterEntity.stepsTitle')}</h3>
      <ol>
        <li>{t('desktop.error.invalidFilterEntity.steps.1')}</li>
        <li>{t('desktop.error.invalidFilterEntity.steps.2')}</li>
        <li>{t('desktop.error.invalidFilterEntity.steps.3')}</li>
        <li>{t('desktop.error.invalidFilterEntity.steps.4')}</li>
      </ol>
      <p className='note'>{t('desktop.error.invalidFilterEntity.note')}</p>
    </div>
  );
}

function ErrorNotificationComponent({ className }: { className?: string }) {
  const error = useAtomValue(errorAtom);

  if (!error) {
    return null;
  }

  const title =
    error.kind === 'invalidFilterEntity'
      ? t('desktop.error.invalidFilterEntity.title')
      : t('desktop.error.view.title');

  return (
    <div {...{ className }}>
      <WindIcon />
      <h2>{title}</h2>
      <div className='description'>
        <p>{error.message}</p>
        {error.kind === 'invalidFilterEntity' && <InvalidFilterEntityGuide />}
        {error.detail && error.detail !== error.message && (
          <details>
            <summary>{t('desktop.error.view.detailSummary')}</summary>
            <pre>
              <code>{error.code ? `[${error.code}] ${error.detail}` : error.detail}</code>
            </pre>
          </details>
        )}
      </div>
      <Button variant='contained' color='primary' size='large' onClick={() => location.reload()}>
        {t('desktop.error.view.reload')}
      </Button>
    </div>
  );
}

const StyledComponent = styled(ErrorNotificationComponent)`
  min-height: 400px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 48px;
  max-width: 600px;
  margin: 0 auto;

  h2 {
    font-size: 18px;
    font-weight: 600;
    color: #0007;
    padding: 0;
    margin: 0;
    text-align: center;
  }
  p {
    margin: 0;
    color: #0005;
  }
  svg {
    opacity: 0.4;
    filter: drop-shadow(2px 2px 3px #0002);
    width: 200px;
    height: 200px;
  }

  .description {
    display: grid;
    gap: 24px;
    width: 100%;
  }

  .guide {
    display: grid;
    gap: 8px;

    h3 {
      font-size: 14px;
      font-weight: 600;
      color: #0007;
      margin: 0;
    }
    ol {
      list-style: decimal;
      padding-inline-start: 20px;
      display: grid;
      gap: 4px;
      color: #0007;
      font-size: 14px;
    }
    .note {
      font-size: 12px;
    }
  }

  details {
    font-size: 12px;
    color: #0007;

    summary {
      cursor: pointer;
    }
    pre {
      margin: 8px 0 0;
      padding: 8px;
      background-color: #0000000a;
      border-radius: 4px;
      overflow-x: auto;
    }
  }
`;

export default StyledComponent;
