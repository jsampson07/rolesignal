type MatchSignalListProps = {
  label?: string;
  items: string[];
  className: string;
  emptyMessage?: string;
};

export function MatchSignalList({
  label,
  items,
  className,
  emptyMessage = "None",
}: MatchSignalListProps) {
  if (items.length === 0) {
    if (label === undefined) {
      return null;
    }

    return (
      <div className={`signal-list ${className}`}>
        <span className="signal-list__label">{label}</span>
        <span className="signal-list__empty">{emptyMessage}</span>
      </div>
    );
  }

  return (
    <div className={`signal-list ${className}`}>
      {label ? <span className="signal-list__label">{label}</span> : null}
      <ul className="signal-list__items">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
