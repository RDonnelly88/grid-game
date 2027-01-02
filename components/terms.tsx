/** What some things are called, and what each one is. */
export const Terms = ({ all }: { all: { name: string; what: string }[] }) => (
  <dl className="mt-2">
    {all.map(({ name, what }) => (
      <div
        key={name}
        className="border-t border-edge py-3 first:border-0 sm:grid sm:grid-cols-[150px_1fr] sm:gap-4"
      >
        <dt className="font-bold">{name}</dt>
        <dd>{what}</dd>
      </div>
    ))}
  </dl>
);
