export function EmptyState(p: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}): React.JSX.Element {
  return (
    <div>
      <h2>{p.title}</h2>
      {p.description && <p>{p.description}</p>}
      {p.action}
    </div>
  );
}
