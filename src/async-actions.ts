import { Notice } from "obsidian";

/** Run an asynchronous UI operation without returning a promise to Obsidian/DOM. */
export function asyncAction<Args extends unknown[]>(
  action: (...args: Args) => Promise<unknown>,
): (...args: Args) => void {
  return (...args) => {
    try {
      void action(...args).catch(reportActionError);
    } catch (error) {
      reportActionError(error);
    }
  };
}

/** Start a promise-returning operation from a synchronous callback. */
export function runAction(action: () => Promise<unknown>): void {
  asyncAction(action)();
}

function reportActionError(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  new Notice(`Folio: ${message}`);
}
