import styled from '@emotion/styled';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { DeepReadonly } from 'utility-types';
import { sanitizeRichText } from '@/lib/sanitize';

type Props = DeepReadonly<{ field: kintoneAPI.field.RichText }>;

/**
 * 無害化をすり抜けた装飾(負のマージン・z-index 等)でも、セルの外に重ねて表示できないよう閉じ込める
 *
 * - contain: paint で描画をこの要素内に限定し、position: fixed の子孫もこの要素を基準にする
 * - isolation: isolate で z-index をこの要素内で完結させる
 * - 幅の広い表や画像は、切り取らずに横スクロールで表示する
 */
const Container = styled.div`
  contain: paint;
  isolation: isolate;
  overflow-x: auto;
`;

export default function RichTextFieldValue(props: Props) {
  return (
    <Container
      // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitizeRichText で無害化した HTML のみを渡している
      dangerouslySetInnerHTML={{ __html: sanitizeRichText(props.field.value) }}
    />
  );
}
