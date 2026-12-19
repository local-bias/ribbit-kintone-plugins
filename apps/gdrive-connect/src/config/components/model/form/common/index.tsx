import { Alert, FormSection, Stack, TextField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { getCommonPropertyAtom } from '@/config/states/plugin';
import { OAUTH_CALLBACK_URL } from '@/lib/constants';

const oauthClientIdAtom = getCommonPropertyAtom('oauthClientId');
const oauthClientSecretAtom = getCommonPropertyAtom('oauthClientSecret');

function CommonSettingsForm() {
  const [clientId, setClientId] = useAtom(oauthClientIdAtom);
  const [clientSecret, setClientSecret] = useAtom(oauthClientSecretAtom);

  return (
    <Stack gap='lg'>
      <FormSection
        title='Google連携'
        description={
          <>
            Google Cloud ConsoleでOAuth 2.0クライアントID(種類: ウェブアプリケーション)を作成し、
            Drive APIを有効化した上で、発行されたクライアントIDを入力してください。
            <br />
            OAuthクライアントの「承認済みのリダイレクトURI」には、次のURLを登録してください。
          </>
        }
      >
        <Stack gap='md'>
          <Alert tone='info'>
            <span className='font-mono break-all'>{OAUTH_CALLBACK_URL}</span>
          </Alert>
          <Alert tone='warning'>
            Googleの仕様上、「ウェブアプリケーション」タイプのOAuthクライアントはPKCEを使用していても
            クライアントシークレットが必須です。本プラグインはバックエンドを持たないため、
            クライアントシークレットもこの設定画面に入力していただく必要があります。この値はKintoneの
            プラグイン設定として保存され、該当Kintone環境の管理者が閲覧可能です(完全な機密情報としては
            扱われません)。
          </Alert>
          <TextField
            label='OAuthクライアントID'
            placeholder='xxxxxxxx.apps.googleusercontent.com'
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            width='lg'
          />
          <TextField
            label='OAuthクライアントシークレット'
            placeholder='GOCSPX-xxxxxxxxxxxxxxxxxxxxxxxxxxxx'
            type='password'
            value={clientSecret}
            onChange={(e) => setClientSecret(e.target.value)}
            width='lg'
          />
        </Stack>
      </FormSection>
    </Stack>
  );
}

export default CommonSettingsForm;
