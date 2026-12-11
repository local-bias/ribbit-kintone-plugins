import type { Font, Template } from '@pdfme/common';
import { Designer } from '@pdfme/ui';
import { type FC, useEffect, useRef } from 'react';
import { pdfmePlugins } from '@/lib/pdf/plugins';

type PdfmeCanvasProps = {
  template: Template;
  font: Font;
  /** 外部からのテンプレート差し替え（AI反映や要素追加・PDF変更）を検知するリビジョン番号 */
  revision: number;
  onChangeTemplate: (nextTemplate: Template) => void;
};

/**
 * `@pdfme/ui` の命令型 Designer インスタンスをライト DOM コンテナへマウントするラッパー。
 * Shadow DOM の外側（Portal 先の document.body）に配置することで Ant Design の CSS 注入を正常動作させる。
 */
export const PdfmeCanvas: FC<PdfmeCanvasProps> = ({
  template,
  font,
  revision,
  onChangeTemplate,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const designerRef = useRef<Designer | null>(null);
  const onChangeRef = useRef(onChangeTemplate);
  onChangeRef.current = onChangeTemplate;

  const latestTemplateRef = useRef(template);
  latestTemplateRef.current = template;

  const latestRevisionRef = useRef(revision);
  latestRevisionRef.current = revision;

  const lastAppliedRevisionRef = useRef(revision);

  // Designer の生成・破棄
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const designer = new Designer({
      domContainer: container,
      template: latestTemplateRef.current,
      plugins: pdfmePlugins,
      options: {
        font,
        lang: 'ja',
      },
    });

    designer.onChangeTemplate((updated) => {
      onChangeRef.current(updated);
    });

    designerRef.current = designer;
    lastAppliedRevisionRef.current = latestRevisionRef.current;

    return () => {
      designer.destroy();
      designerRef.current = null;
    };
  }, [font]);

  // 外部更新（AIマッピング反映・クイック要素追加・ベースPDF差し替え）時のみ Designer へ再流し込み
  useEffect(() => {
    if (lastAppliedRevisionRef.current === revision) return;
    lastAppliedRevisionRef.current = revision;
    const designer = designerRef.current;
    if (designer) {
      designer.updateTemplate(latestTemplateRef.current);
    }
  }, [revision]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        minHeight: 500,
        position: 'relative',
        overflow: 'hidden',
      }}
    />
  );
};
