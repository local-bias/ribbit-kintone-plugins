/**
 * 行番号つきのコード表示(読み取り専用)
 *
 * 構文ハイライトはv1では入れない(バンドルサイズ優先。docs/06-ui.md 5章)。
 * コードは文字列として描画し、HTMLとして解釈しない
 */
export function CodeView(props: { code: string; label: string }) {
  const lines = props.code.split(/\r\n|\r|\n/);
  return (
    <section
      aria-label={props.label}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: キーボードで長いコードを横・縦スクロールできるようにする
      tabIndex={0}
      className='max-h-96 overflow-auto rounded-control border border-hairline bg-bg-subtle py-2 focus-visible:outline-none focus-visible:shadow-focus'
    >
      <pre className='m-0 font-mono text-xs leading-[1.6] text-fg [tab-size:2]'>
        <code className='block min-w-max'>
          {lines.map((line, index) => (
            // 行は並び替わらず、同じ位置の行は同じ行として扱ってよい
            // biome-ignore lint/suspicious/noArrayIndexKey: 行番号そのものが識別子
            <span key={index} className='flex pr-3 whitespace-pre'>
              <span
                aria-hidden='true'
                className='mr-3 inline-block w-11 shrink-0 border-r border-hairline pr-2.5 text-right text-fg-subtle tabular-nums select-none'
              >
                {index + 1}
              </span>
              <span>{line}</span>
            </span>
          ))}
        </code>
      </pre>
    </section>
  );
}
