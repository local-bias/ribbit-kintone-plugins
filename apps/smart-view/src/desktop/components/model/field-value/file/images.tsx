import styled from '@emotion/styled';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { Skeleton } from '@mui/material';
import { useAtomValue } from '@repo/jotai';
import { Suspense } from 'react';
import { useInView } from '../../../../hooks/use-in-view';
import { useRetainedFileUrlRef } from '../../../../hooks/use-retained-file-url-ref';
import { fileUrlAtom } from '../../../../states/kintone';

type Props = { files: kintoneAPI.field.File['value'] };
type ImageProps = { file: kintoneAPI.field.File['value'][number] };

function Image({ file }: ImageProps) {
  const fileUrl = useAtomValue(fileUrlAtom(file.fileKey));
  const imageRef = useRetainedFileUrlRef(file.fileKey);
  if (!fileUrl) {
    return null;
  }
  return <img ref={imageRef} src={fileUrl} />;
}

const SKELETON_SX = {
  width: 50,
  maxWidth: '100%',
  height: 'auto',
  aspectRatio: '1',
} as const;

/** 画像の取得は、画面に入ってから始める */
function ImageContainer(props: ImageProps) {
  const [ref, inView] = useInView<HTMLSpanElement>();
  if (!inView) {
    return <Skeleton ref={ref} variant='rounded' sx={SKELETON_SX} />;
  }
  return (
    <Suspense fallback={<Skeleton variant='rounded' sx={SKELETON_SX} />}>
      <Image {...props} />
    </Suspense>
  );
}

function Container({ className, files }: Props & { className?: string }) {
  return (
    <div className={className}>
      {files.map((file, i) => (
        <ImageContainer key={i} file={file} />
      ))}
    </div>
  );
}

const StyledContainer = styled(Container)`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;

  img {
    width: 50px;
    max-width: 100%;
    height: auto;
    aspect-ratio: 1;
    object-fit: cover;
    border-radius: 4px;
  }
`;

export default StyledContainer;
