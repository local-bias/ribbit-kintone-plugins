import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { FieldCombobox, Skeleton } from '@repo/design-system';
import { type Atom, type PrimitiveAtom, useAtomValue, useSetAtom } from 'jotai';
import { type FC, Suspense } from 'react';
import { LANGUAGE } from '@/lib/global';

type Props = {
  appPropertiesAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  fieldCodeAtom: PrimitiveAtom<string>;
};

const fieldLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

const Component: FC<Props> = ({ appPropertiesAtom, fieldCodeAtom }) => {
  const fields = useAtomValue(appPropertiesAtom);
  const fieldCode = useAtomValue(fieldCodeAtom);
  const setFieldCode = useSetAtom(fieldCodeAtom);

  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(code) => setFieldCode(code)}
      label='対象フィールド'
      lang={fieldLang}
      width='lg'
    />
  );
};

const Container: FC<Props> = (props) => {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <Component {...props} />
    </Suspense>
  );
};

export default Container;
