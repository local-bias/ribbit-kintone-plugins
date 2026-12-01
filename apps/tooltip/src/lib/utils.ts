export function withPrefix(className: string) {
  return className
    .split(' ')
    .map((c) => `rad:${c}`)
    .join(' ');
}
