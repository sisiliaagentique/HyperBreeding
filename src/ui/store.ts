/** Shared view state between the Phaser scene and the DOM UI (not saved with the game). */
import type { Dir } from "../simulation/state";
import { Emitter } from "../core/events";

export type Tool = "select" | "build" | "demolish" | "parcel";

export interface Selection {
  kind: "building" | "animal";
  id: string;
}

export interface Settings {
  volume: number;
  uiScale: number;
  lang: "fr" | "en";
  reducedMotion: boolean;
  grid: boolean;
  maxAnimated: number;
}

const SETTINGS_KEY = "hyperbreeding.settings";

export const DEFAULT_SETTINGS: Settings = { volume: 0.5, uiScale: 1, lang: "fr", reducedMotion: false, grid: false, maxAnimated: 400 };

export interface StoreEvents extends Record<string, unknown> {
  tool: Tool;
  select: Selection | null;
  settings: Settings;
  toast: { text: string; kind: string; rank?: number };
  focus: { x: number; y: number };
  moveMode: string | null;
}

class Store {
  tool: Tool = "select";
  buildType: string | null = null;
  dir: Dir = 0;
  selection: Selection | null = null;
  /** animals ticked for breeding in the enclosure inspector */
  breedPick: string[] = [];
  hover: { x: number; y: number } | null = null;
  /** animal waiting for a destination enclosure to be clicked on the map */
  moveAnimal: string | null = null;
  /** animal under the cursor on the map */
  hoverAnimal: string | null = null;
  settings: Settings = loadSettings();
  readonly events = new Emitter<StoreEvents>();

  setTool(tool: Tool, buildType: string | null = null) {
    this.tool = tool;
    this.buildType = buildType;
    this.events.emit("tool", tool);
  }

  setMoveAnimal(id: string | null) {
    this.moveAnimal = id;
    this.events.emit("moveMode", id);
  }

  select(sel: Selection | null) {
    if (sel?.id !== this.selection?.id) this.breedPick = [];
    this.selection = sel;
    this.events.emit("select", sel);
  }

  saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      /* private mode */
    }
    this.events.emit("settings", this.settings);
  }

  toast(text: string, kind = "info", rank?: number) {
    this.events.emit("toast", { text, kind, rank });
  }
}

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return { ...DEFAULT_SETTINGS };
}

export const store = new Store();
