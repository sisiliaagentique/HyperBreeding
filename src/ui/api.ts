/** Callbacks the Phaser scene uses to talk to the DOM UI (set by ui.ts at startup). */
export interface UiApi {
  confirm(text: string, onYes: () => void, danger?: boolean): void;
  error(key: string, params?: Record<string, string | number>): void;
  sfx(name: "click" | "coin" | "build" | "error" | "mutation" | "discover"): void;
}

export const uiApi: UiApi = {
  confirm: (_t, yes) => yes(),
  error: () => {},
  sfx: () => {},
};
