import { FieldCombobox, Skeleton } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { Link2 } from 'lucide-react';
import { type FC, Suspense } from 'react';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { bindableAppFieldsAtom, dstAppFieldsState } from '../../../states/kintone';
import { dstKeyFieldCodeAtom, srcKeyFieldCodeAtom } from '../../../states/plugin';

const fieldLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

const SrcKeyFieldCodeSelect: FC = () => {
  const fields = useAtomValue(bindableAppFieldsAtom);
  const srcKeyFieldCode = useAtomValue(srcKeyFieldCodeAtom);
  const setSrcKeyFieldCode = useSetAtom(srcKeyFieldCodeAtom);

  return (
    <FieldCombobox
      fields={fields}
      label={t('config.condition.keyFieldCode.src.label')}
      value={srcKeyFieldCode}
      lang={fieldLang}
      width='lg'
      onChange={(code) => setSrcKeyFieldCode(code)}
    />
  );
};

const DstKeyFieldCodeSelect: FC = () => {
  const fields = useAtomValue(dstAppFieldsState);
  const dstKeyFieldCode = useAtomValue(dstKeyFieldCodeAtom);
  const setDstKeyFieldCode = useSetAtom(dstKeyFieldCodeAtom);

  return (
    <FieldCombobox
      fields={fields}
      label={t('config.condition.keyFieldCode.dst.label')}
      value={dstKeyFieldCode}
      lang={fieldLang}
      width='lg'
      onChange={(code) => setDstKeyFieldCode(code)}
    />
  );
};

const Container: FC = () => {
  return (
    <div className='flex flex-wrap items-center gap-3'>
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <SrcKeyFieldCodeSelect />
      </Suspense>
      <Link2 className='size-4 shrink-0 text-fg-muted' aria-hidden='true' />
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <DstKeyFieldCodeSelect />
      </Suspense>
    </div>
  );
};

export default Container;
