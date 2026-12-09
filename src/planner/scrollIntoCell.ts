// Scrolls ONLY the planner cell that holds the item, just far enough to show the whole card
// ("nearest", like scrollIntoView). scrollIntoView itself is not used here because it also moves
// every other scrollable ancestor: the clipped, panned calendar viewport and the page.
export function scrollItemIntoCell(itemId: string) {
  const el = document.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(itemId)}"]`);
  const scroller = el?.closest<HTMLElement>(".cell-scroll");
  if (!el || !scroller || scroller.scrollHeight <= scroller.clientHeight) return;
  const card = el.getBoundingClientRect();
  const box = scroller.getBoundingClientRect();
  const scale = scroller.clientHeight ? box.height / scroller.clientHeight : 1; // the grid's zoom
  const pad = 6 * scale; // the cell's own padding
  if (card.top < box.top + pad) scroller.scrollTop -= (box.top + pad - card.top) / scale;
  else if (card.bottom > box.bottom - pad) scroller.scrollTop += (card.bottom - (box.bottom - pad)) / scale;
}
