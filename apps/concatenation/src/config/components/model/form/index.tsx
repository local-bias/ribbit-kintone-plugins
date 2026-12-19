import { FormSection, Stack } from '@repo/design-system';
import { t } from '@/lib/i18n';
import DeleteButton from './condition-delete-button';
import ConcatenationItemsForm from './form-concatenation-items';
import TargetFieldForm from './form-target-field';

export default function ConditionForm() {
  return (
    <div className='p-4 sm:p-6'>
      <Stack gap='none'>
        <FormSection
          title={t('config.targetField.title')}
          description={t('config.targetField.description')}
        >
          <TargetFieldForm />
        </FormSection>
        <FormSection
          title={t('config.concatenationItems.title')}
          description={
            <>
              文字列やフィールド情報を結合する設定を行います。
              <br />
              日付、日時、時刻フィールドのフォーマットについては
              <a
                href='https://moment.github.io/luxon/#/formatting?id=table-of-tokens'
                target='_blank'
                rel='noopener noreferrer'
                className='text-primary underline underline-offset-2'
              >
                Luxonのドキュメント
              </a>
              を参照してください。
            </>
          }
        >
          <ConcatenationItemsForm />
        </FormSection>
      </Stack>
      <div className='mt-6'>
        <DeleteButton />
      </div>
    </div>
  );
}
