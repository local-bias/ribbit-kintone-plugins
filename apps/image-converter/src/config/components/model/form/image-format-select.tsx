import { SelectField, Skeleton } from '@repo/design-system';
import { atom, useAtomValue, useSetAtom } from 'jotai';
import { type FC, Suspense } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { IMAGE_FORMAT_LIST, type ImageFormat } from '@/schema/image';

const imageFormatAtom = getConditionPropertyAtom('imageFormat');

const handleFormatChange = atom(null, (_, set, newValue: ImageFormat) => {
  set(imageFormatAtom, newValue);
});

const FORMAT_OPTIONS = IMAGE_FORMAT_LIST.map((format) => ({ value: format, label: format }));

const Component: FC = () => {
  const format = useAtomValue(imageFormatAtom);
  const onChange = useSetAtom(handleFormatChange);

  return (
    <SelectField
      label='画像形式'
      value={format}
      width='sm'
      options={FORMAT_OPTIONS}
      onChange={(e) => onChange(e.target.value as ImageFormat)}
    />
  );
};

const ImageFormatSelectForm: FC = () => (
  <Suspense fallback={<Skeleton width='sm' height='input' />}>
    <Component />
  </Suspense>
);

export default ImageFormatSelectForm;
