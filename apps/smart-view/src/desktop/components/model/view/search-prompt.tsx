import styled from '@emotion/styled';
import SearchIcon from '@mui/icons-material/Search';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { Button, CircularProgress } from '@mui/material';
import type { AwaitingSearchReason } from '@/desktop/states/records';
import { t } from '@/lib/i18n';

const SearchPromptViewStyle = styled.div`
  min-height: 400px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 24px;

  h2 {
    font-size: 18px;
    font-weight: 600;
    color: #0007;
    padding: 0;
    margin: 0;
  }
  p {
    margin: 0;
    color: #0005;
  }
  .prompt-icon {
    opacity: 0.25;
    width: 120px;
    height: 120px;
  }
`;

type Props = {
  reason: AwaitingSearchReason;
};

/** 「検索条件が入力されるまでレコードを表示しない」設定で、一覧の代わりに表示する */
export default function SearchPromptView({ reason }: Props) {
  if (reason === 'loading') {
    return (
      <SearchPromptViewStyle role='status'>
        <CircularProgress size={40} />
        <p>{t('desktop.app.searchPrompt.loading')}</p>
      </SearchPromptViewStyle>
    );
  }
  if (reason === 'reload') {
    return (
      <SearchPromptViewStyle role='alert'>
        <WarningAmberIcon className='prompt-icon' />
        <p>{t('desktop.app.searchPrompt.reload')}</p>
        <Button variant='outlined' onClick={() => location.reload()}>
          {t('common.reload')}
        </Button>
      </SearchPromptViewStyle>
    );
  }
  return (
    <SearchPromptViewStyle>
      <SearchIcon className='prompt-icon' />
      <h2>{t('desktop.app.searchPrompt.title')}</h2>
      <p>{t('desktop.app.searchPrompt.description')}</p>
    </SearchPromptViewStyle>
  );
}
