/** Text with **bold**. */
export const Rich = ({ children }: { children: string }) =>
  children
    .split(/\*\*(.+?)\*\*/g)
    .map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));
