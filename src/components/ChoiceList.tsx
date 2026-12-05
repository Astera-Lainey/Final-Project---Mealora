export function ChoiceList({
  choices,
  selected,
  onSelect,
}: {
  choices: string[];
  selected: string;
  onSelect: (x: string) => void;
}) {
  return (
    <div className="choice-list">
      {choices.map((x) => (
        <button
          className={x === selected ? "selected" : ""}
          aria-pressed={x === selected}
          onClick={() => onSelect(x)}
          key={x}
        >
          <strong>{x}</strong>
          {choices.length === 3 && (
            <span>
              {x === "Lose weight"
                ? "A gentle deficit, with room to enjoy food."
                : x === "Maintain weight"
                  ? "Nourish your body and keep your balance."
                  : "A little extra energy to support your growth."}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
