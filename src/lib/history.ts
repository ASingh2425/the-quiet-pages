/** Undo for one entry. Pages are re-rendered as text reflows, so the browser's own undo cannot be used. */
interface Edit { at: number; removed: string; inserted: string; caretBefore: number; time: number }

export class EditHistory {
  private undoStack: Edit[] = [];
  private redoStack: Edit[] = [];

  record(at: number, removed: string, inserted: string, caretBefore: number, now = Date.now()) {
    this.redoStack = [];
    const last = this.undoStack.at(-1);
    const typing = last && !removed && !last.removed && inserted.length <= 2 && last.at + last.inserted.length === at
      && now - last.time < 1500 && !inserted.includes('\n') && !(/\s$/.test(last.inserted) && !/^\s/.test(inserted));
    if (typing) { last.inserted += inserted; last.time = now; return; }
    const erasing = last && !inserted && !last.inserted && removed.length <= 2 && at + removed.length === last.at && now - last.time < 1500;
    if (erasing) { last.removed = removed + last.removed; last.at = at; last.time = now; return; }
    this.undoStack.push({ at, removed, inserted, caretBefore, time: now });
    if (this.undoStack.length > 500) this.undoStack.shift();
  }
  undo(body: string): { body: string; caret: number } | null {
    const e = this.undoStack.pop();
    if (!e) return null;
    this.redoStack.push(e);
    return { body: body.slice(0, e.at) + e.removed + body.slice(e.at + e.inserted.length), caret: e.caretBefore };
  }
  redo(body: string): { body: string; caret: number } | null {
    const e = this.redoStack.pop();
    if (!e) return null;
    this.undoStack.push({ ...e, time: 0 });
    return { body: body.slice(0, e.at) + e.inserted + body.slice(e.at + e.removed.length), caret: e.at + e.inserted.length };
  }
}
