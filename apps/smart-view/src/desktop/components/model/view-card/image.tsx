import styled from '@emotion/styled';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { Skeleton } from '@mui/material';
import { useAtomValue } from '@repo/jotai';
import { Suspense } from 'react';
import { useInView } from '@/desktop/hooks/use-in-view';
import { useRetainedFileUrlRef } from '@/desktop/hooks/use-retained-file-url-ref';
import { fileUrlAtom } from '@/desktop/states/kintone';
import ViewCardNoImage from './no-image';

type Props = { file: kintoneAPI.field.File['value'][number] | null; className?: string };
type ImageProps = { file: kintoneAPI.field.File['value'][number] };

function ViewCardImage({ file }: ImageProps) {
  const fileUrl = useAtomValue(fileUrlAtom(file.fileKey));
  const imageRef = useRetainedFileUrlRef(file.fileKey);
  if (!fileUrl) {
    return null;
  }
  return <img ref={imageRef} src={fileUrl} />;
}

/** 画像の取得は、画面に入ってから始める */
function ViewCardImageSuspense({ file }: ImageProps) {
  const [ref, inView] = useInView<HTMLSpanElement>();
  if (!inView) {
    return <Skeleton ref={ref} variant='rectangular' width='100%' height='100%' />;
  }
  return (
    <Suspense fallback={<Skeleton variant='rectangular' width='100%' height='100%' />}>
      <ViewCardImage file={file} />
    </Suspense>
  );
}

export default function ViewCardImageContainer({ className, file }: Props) {
  return (
    <Container className={className}>
      {file ? <ViewCardImageSuspense file={file} /> : <ViewCardNoImage />}
    </Container>
  );
}

const Container = styled.div`
  display: grid;
  overflow: hidden;
  img {
    object-fit: cover;
    width: 100%;
    height: 100%;
  }
`;
