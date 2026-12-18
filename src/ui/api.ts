import type { SfxName } from "./audio";

/** Callbacks the Phaser scene uses to talk to the DOM UI (set by ui.ts at startup). */
export interface UiApi {
  confirm(text: string, onYes: () => void, danger?: boolean): void;
  error(key: string, params?: Record<string, string | number>): void;
  sfx(name: SfxName, opts?: { amount?: number; delay?: number }): void;
  /** world → DOM effects (flying items / coins / floating text) */
  itemsToStock(itemId: string, n: number, x: number, y: number): void;
  coinsToMoney(amount: number, x: number, y: number): void;
  floatText(x: number, y: number, html: string, cls?: string): void;
}

export const uiApi: UiApi = {
  confirm: (_t, yes) => yes(),
  error: () => {},
  sfx: () => {},
  itemsToStock: () => {},
  coinsToMoney: () => {},
  floatText: () => {},
};
