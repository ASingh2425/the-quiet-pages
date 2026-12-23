/** The rounded leather spine with raised bands, seen while the book is closed. */
export function JournalSpine() {
  return (
    <div className="spine" aria-hidden="true">
      {[12, 30, 68, 86].map((top) => <span key={top} className="band" style={{ top: `${top}%` }} />)}
    </div>
  );
}
