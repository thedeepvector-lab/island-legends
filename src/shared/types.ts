export type IslandId = "hearthhome" | "sandbar" | "whisperwood" | "pebblebreak" | "coralveil" | "emberkey" | "moonlit";
export type NpcId = "mira" | "tovan" | "pip" | "neri" | "edda";
export type Container = "pack" | "storage" | "overflow";
export type Bag = Record<string, number>;

export interface Avatar { skin: number; hair: number; shirt: number; hat: string }

export interface Settings {
  master: number; music: number; ambience: number; effects: number;
  quality: "low" | "medium" | "high";
  reducedMotion: boolean;
  uiScale: number;
  camSensitivity: number;
  invertY: boolean;
  subtitles: boolean;
  hints: boolean;
  keys: Record<string, string>;
}

export interface VoyageEvent { id: number; type: "crate" | "bottle" | "fish"; t: number; lane: number; claimed: boolean }
export interface Voyage { from: IslandId; to: IslandId; departAt: number; duration: number; mode: "guided" | "steer"; events: VoyageEvent[]; weather: string }

export interface PlayerState {
  id: string;
  name: string;
  created: boolean;
  createdAt: number;
  xp: number;
  shells: number;
  shards: number;
  reputation: number;
  avatar: Avatar;
  hats: string[];
  tools: string[];
  island: IslandId;
  pos: { x: number; z: number } | null;
  boatTier: number;
  homeLevel: number;
  energy: number;
  energyAt: number;
  skills: { gather: number; craft: number; wayfind: number; fish: number };
  flags: Record<string, number>;
  recipes: string[];
  counters: Record<string, number>;
  quick: (string | null)[];
  voyage: Voyage | null;
  lastGatherAt: number;
  gifts: Record<string, number>;
  puzzle: Record<string, number[]>;
  fog: Record<string, string>;
  settings: Settings;
  cast: { spot: string; castAt: number; biteAt: number; zone: number } | null;
}

export interface PlotState { prepared?: boolean; crop?: string; progress?: number; tickAt?: number; wateredUntil?: number }
export interface Structure { id: string; island: IslandId; type: string; x: number; z: number; rot: number; s?: PlotState }

export interface QuestProgress { st: "active" | "done"; p: number[]; at?: number }
export interface DiscoveryEntry { at: number; loc: string; d?: { size?: number; count?: number } }
export interface Friendship { pts: number; st: string }

export interface GameState {
  v: number;
  player: PlayerState;
  inv: Record<Container, Bag>;
  structures: Structure[];
  nodes: Record<string, number>;
  quests: Record<string, QuestProgress>;
  disc: Record<string, DiscoveryEntry>;
  friends: Record<string, Friendship>;
  /** Server-only secrets (never sent to the browser). */
  priv: { fish?: { species: string; size: number } };
}

export type SectionKey = "player" | "inv" | "structures" | "nodes" | "quests" | "disc" | "friends";
export const SECTIONS: SectionKey[] = ["player", "inv", "structures", "nodes", "quests", "disc", "friends"];

export interface LedgerEntry { currency: "shells" | "shards" | "reputation" | "item"; delta: number; reason: string }

export type GameEvent =
  | { t: "toast"; msg: string; tone?: "good" | "info" | "warn" }
  | { t: "items"; items: { item: string; qty: number }[]; overflow?: boolean }
  | { t: "quest.started"; id: string }
  | { t: "quest.progressed"; id: string }
  | { t: "quest.completed"; id: string; rewards: string[] }
  | { t: "discovery"; id: string; firstOfKind?: boolean }
  | { t: "tier"; tier: number }
  | { t: "milestone"; title: string; rewards: string[] }
  | { t: "fish"; species: string; size: number; isNew: boolean; record: boolean; clean: boolean }
  | { t: "island.reveal"; island: IslandId }
  | { t: "puzzle"; id: string; ok: boolean; solved?: boolean }
  | { t: "level"; skill: string; level: number }
  | { t: "ending" };

export interface ActionEnvelope { type: string; payload?: Record<string, unknown>; pos?: { x: number; z: number }; key: string }
export type ActionResult =
  | { ok: true; patch: Partial<Pick<GameState, SectionKey>>; events: GameEvent[]; now: number }
  | { ok: false; code: string; message: string; now: number };

export class RuleError extends Error {
  constructor(public code: string, message: string) { super(message); }
}
