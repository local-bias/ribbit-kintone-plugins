import { Alert, FormSection, LinkButton, Stack } from '@repo/design-system';
import { ExternalLink } from 'lucide-react';
import type { FC } from 'react';
import FormatSupportList from '@/components/format-support-list';

const Component: FC = () => (
  <Stack gap='lg'>
    <FormSection
      title='サポートされている変換形式'
      description={
        <>
          当プラグインでは、ブラウザの標準機能を使用して画像の変換を行います。そのため、変換できる形式はブラウザのバージョンや種類によって異なります。
          <br />
          以下の情報は、現在使用されているブラウザで対応している変換形式を確認するためのものです。
        </>
      }
    >
      <FormatSupportList />
    </FormSection>
    <Alert tone='warning'>
      <Stack gap='sm'>
        <p className='m-0 text-xs leading-[1.6]'>
          一部のフォーマットは、Kintoneのプレビュー機能に対応していない場合があります。
          <br />
          Kintoneがプレビューをサポートしているフォーマットについては、以下のリンクを参照してください。
        </p>
        <div>
          <LinkButton
            href='https://jp.cybozu.help/k/ja/id/040481.html#app_othersettings_set_thumbnail_10'
            target='_blank'
            rel='noopener noreferrer'
            variant='outline'
            size='sm'
            endIcon={<ExternalLink size={14} strokeWidth={1.75} aria-hidden='true' />}
          >
            サムネイルが表示されるファイルの形式
          </LinkButton>
        </div>
      </Stack>
    </Alert>
  </Stack>
);

export default Component;
