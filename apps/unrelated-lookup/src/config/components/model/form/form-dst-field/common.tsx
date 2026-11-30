import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { Skeleton } from '@mui/material';
import { JotaiFieldSelect } from '@repo/jotai';
import { type Atom, type PrimitiveAtom, useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { type FC, type FCX, Suspense, useCallback } from 'react';

type Props = {
  appPropertiesAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  fieldCodeAtom: PrimitiveAtom<string>;
};

const Component: FCX<Props> = ({ appPropertiesAtom, fieldCodeAtom }) => {
  const fieldCode = useAtomValue(fieldCodeAtom);

  const onFieldChange = useAtomCallback(
    useCallback(
      (_, set, value: string) => {
        set(fieldCodeAtom, value);
      },
      [fieldCodeAtom]
    )
  );

  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={appPropertiesAtom}
      fieldCode={fieldCode}
      onChange={onFieldChange}
    />
  );
};

const Container: FC<Props> = (props) => {
  return (
    <Suspense fallback={<Skeleton variant='rounded' width={350} height={56} />}>
      <Component {...props} />
    </Suspense>
  );
};

export default Container;
