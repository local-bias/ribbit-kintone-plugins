import { JotaiFieldSelect as BaseJotaiFieldSelect } from '@repo/jotai';
import type { ComponentProps, FC } from 'react';
import { t } from '@/lib/i18n-plugin';

export const JotaiFieldSelect: FC<ComponentProps<typeof BaseJotaiFieldSelect>> = (props) => (
  <BaseJotaiFieldSelect
    label={t('common.field.targetField')}
    placeholder={t('common.field.selectPlaceholder')}
    fieldCodeLabelPrefix={t('common.field.codePrefix')}
    {...props}
  />
);
