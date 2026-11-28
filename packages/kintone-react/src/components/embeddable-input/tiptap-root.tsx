import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';

const cursorBlink = keyframes`
  to {
    visibility: hidden;
  }
`;

/**
 * tiptap のエディタを包む要素。
 *
 * tiptap（@tiptap/core 3.31.3）が document.head に入れる基本スタイル（空白の扱いなど）の写しを持つ。
 * Shadow Root の中では document.head のスタイルが当たらないため、エディタは injectCSS: false にして、
 * こちらを emotion 経由で（Shadow Root の中なら Shadow Root に）入れる。
 * tiptap を更新したときは、@tiptap/core の src/style.ts と見比べること。
 */
export const TiptapRoot = styled.div`
  & .ProseMirror {
    position: relative;
    word-wrap: break-word;
    white-space: pre-wrap;
    white-space: break-spaces;
    -webkit-font-variant-ligatures: none;
    font-variant-ligatures: none;
    font-feature-settings: 'liga' 0;
  }

  & .ProseMirror [contenteditable='false'] {
    white-space: normal;
  }

  & .ProseMirror [contenteditable='false'] [contenteditable='true'] {
    white-space: pre-wrap;
  }

  & .ProseMirror pre {
    white-space: pre-wrap;
  }

  & img.ProseMirror-separator {
    display: inline !important;
    border: none !important;
    margin: 0 !important;
    width: 0 !important;
    height: 0 !important;
  }

  & .ProseMirror-gapcursor {
    display: none;
    pointer-events: none;
    position: absolute;
    margin: 0;
  }

  & .ProseMirror-gapcursor:after {
    content: '';
    display: block;
    position: absolute;
    top: -2px;
    width: 20px;
    border-top: 1px solid black;
    animation: ${cursorBlink} 1.1s steps(2, start) infinite;
  }

  & .ProseMirror-hideselection *::selection {
    background: transparent;
  }

  & .ProseMirror-hideselection *::-moz-selection {
    background: transparent;
  }

  & .ProseMirror-hideselection * {
    caret-color: transparent;
  }

  & .ProseMirror-focused .ProseMirror-gapcursor {
    display: block;
  }
`;
