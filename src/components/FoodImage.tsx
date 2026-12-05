import type { Food } from "../types";
import { dominantTone, largestMacro, macroSplit, pictureFor } from "../foodDisplay";

// A food's picture on a light tint of its main macro. All sizes keep the same proportions.
export function FoodImage({ food, size = 52 }: { food: Food; size?: number }) {
  const picture = pictureFor(food.name);
  const shares = macroSplit(food);
  // A food with no matching picture is tinted by its largest macro, even if under half.
  const tone = !picture && shares ? largestMacro(shares) : dominantTone(food);
  const inner = Math.round(size * 0.78);
  return (
    <span
      className={`food-image tint-${tone}`}
      style={{ width: size, height: size, borderRadius: Math.round((size * 14) / 52) }}
      aria-hidden="true"
    >
      {picture ? (
        <img
          src={`/assets/food/${picture}.webp`}
          alt=""
          width={inner}
          height={inner}
          loading="lazy"
          draggable={false}
        />
      ) : (
        // The generic bowl: empty, so it isn't mistaken for the oats and yogurt picture.
        <svg width={inner} height={inner} viewBox="0 0 32 32" fill="none">
          <path
            d="M4 15h24c0 6.6-5.4 12-12 12S4 21.6 4 15Zm8 12h8"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 5c-1.5 2 1.5 3 0 5.5M19 5c-1.5 2 1.5 3 0 5.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      )}
    </span>
  );
}
