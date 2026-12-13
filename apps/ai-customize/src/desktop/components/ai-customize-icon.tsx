/**
 * 「AI を使ってカスタマイズをコントロールする」ことを示す専用アイコン。
 *
 * - カスタマイズを表すコード記号（`</>`）と設定コントロールのウィンドウ骨格
 * - 右上に AI を象徴する 4 点スパークル（`✦`）を配置し、プラグインアイコンと世界観を統一する
 */
export function AiCustomizeIcon({ className = 'size-7' }: { className?: string }) {
  return (
    <svg
      viewBox='0 0 28 28'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      className={className}
    >
      {/* カスタマイズを制御するコントロールウィンドウ枠（右上は AI スパークル用に開放） */}
      <path
        d='M13.5 5H6.5C4.843 5 3.5 6.343 3.5 8V20.5C3.5 22.157 4.843 23.5 6.5 23.5H19.5C21.157 23.5 22.5 22.157 22.5 20.5V14.5'
        stroke='currentColor'
        strokeWidth='1.8'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      {/* コントロールヘッダー区切り（左側に操作ドット 2 点） */}
      <circle cx='7' cy='8.5' r='0.9' fill='currentColor' />
      <circle cx='10' cy='8.5' r='0.9' fill='currentColor' />
      {/* コード／カスタマイズ（</>） */}
      <path
        d='M9.5 14L7 16.5L9.5 19'
        stroke='currentColor'
        strokeWidth='1.75'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M16.5 14L19 16.5L16.5 19'
        stroke='currentColor'
        strokeWidth='1.75'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
      <path
        d='M14.1 13.4L11.9 19.6'
        stroke='currentColor'
        strokeWidth='1.75'
        strokeLinecap='round'
      />
      {/* AI を象徴する 4 点スパークル */}
      <path
        d='M21 2.2C21.45 5.45 22.55 6.55 25.8 7C22.55 7.45 21.45 8.55 21 11.8C20.55 8.55 19.45 7.45 16.2 7C19.45 6.55 20.55 5.45 21 2.2Z'
        fill='currentColor'
      />
    </svg>
  );
}
