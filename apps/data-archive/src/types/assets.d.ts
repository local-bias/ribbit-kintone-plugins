declare module '*.wasm?inline' {
  const dataUrl: string;
  export default dataUrl;
}

declare module '*.css?inline' {
  const css: string;
  export default css;
}
