import { useWeekInBalance } from "../store/useWeekInBalance";

const PIECES = 18; // confetti pieces
const COLOURS = ["accent", "carbs", "protein", "fat", "leaf"]; // classes using existing colours

// A positive banner for a balanced week, with a light CSS confetti burst. The burst is only
// animated for people who haven't asked for less motion (see the CSS). Shows nothing otherwise.
export function BalanceBanner() {
  const inBalance = useWeekInBalance();
  if (!inBalance) return null;
  return (
    <div className="balance-banner" role="status">
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: PIECES }, (_, i) => (
          <i
            key={i}
            className={COLOURS[i % COLOURS.length]}
            // Spread across the width, each starting a little later; no random numbers needed.
            style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 0.08}s` }}
          />
        ))}
      </div>
      <b>Your whole week is in balance</b>
      <span>Every day is within 10% of your calorie goal. Well done.</span>
    </div>
  );
}
