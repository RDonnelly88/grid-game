/** Text with **bold**. */
export const Rich = ({ children }: { children: string }) =>
  // oxlint-disable-next-line react/no-array-index-key
  children
    .split(/\*\*(.+?)\*\*/g)
    .map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));
