"use client";
import { useSyncExternalStore } from "react";
import type { GameEvent, GameState, IslandId, NpcId } from "@/shared/types";

export type Panel = null | "inventory" | "craft" | "build" | "map" | "journal" | "collection" | "settings" | "help" | "shop" | "storage" | "home" | "board" | "avatar" | "menu";
export interface Prompt { key: string; name: string; verb: string; icon?: string; note?: string; blocked?: boolean }
export interface Toast { id: number; msg: string; tone: "good" | "info" | "warn"; icon?: string }
export type Card =
  | { k: "quest.started"; id: string }
  | { k: "quest.completed"; id: string; rewards: string[] }
  | { k: "milestone"; title: string; rewards: string[] }
  | { k: "tier"; tier: number }
  | { k: "fish"; species: string; size: number; isNew: boolean; record: boolean; clean: boolean }
  | { k: "reveal"; island: IslandId }
  | { k: "discovery"; id: string }
  | { k: "text"; title: string; icon: string; text: string }
  | { k: "stele" }
  | { k: "ending" };

export interface UIState {
  phase: "loading" | "create" | "playing" | "error";
  error?: string;
  loadStep: string;
  panel: Panel;
  panelArg?: string;
  dialogue: { npc: NpcId } | null;
  prompt: Prompt | null;
  toasts: Toast[];
  cards: Card[];
  mode: "island" | "sea";
  build: { type: string | null; moveId: string | null; edit: boolean; valid: boolean; reason: string | null; target: string | null } | null;
  fishing: null | "casting" | "waiting" | "bite" | "reeling";
  tracked: string | null;
  online: boolean;
  pending: number;
  zone: string;
  touch: boolean;
  confirm: { title: string; text: string; yes: string; onYes: () => void } | null;
  hint: string | null;
  seenHints: Record<string, 1>;
}
/** Values that change every frame. Components read these inside requestAnimationFrame instead of re-rendering. */
export interface Live {
  progress: number; x: number; z: number; heading: number; camYaw: number;
  fish: { marker: number; zone: number; zoneSize: number; fill: number };
  sea: { t: number; x: number };
  fps: number;
}

class Store {
  state!: GameState;
  ui: UIState = {
    phase: "loading", loadStep: "Waking up the island…", panel: null, dialogue: null, prompt: null, toasts: [], cards: [], mode: "island", build: null,
    fishing: null, tracked: null, online: true, pending: 0, zone: "", touch: false, confirm: null, hint: null, seenHints: {},
  };
  live: Live = { progress: 0, x: 0, z: 0, heading: 0, camYaw: 0, fish: { marker: 0.5, zone: 0.5, zoneSize: 0.3, fill: 0.3 }, sea: { t: 0, x: 0 }, fps: 60 };
  /** serverNow - Date.now(): lets the browser show growth timers using the server's clock. */
  offset = 0;
  version = 0;
  private subs = new Set<() => void>();
  private toastId = 1;
  now = () => Date.now() + this.offset;
  subscribe = (fn: () => void) => { this.subs.add(fn); return () => { this.subs.delete(fn); }; };
  emit = () => { this.version++; this.subs.forEach((f) => f()); };
  set(patch: Partial<UIState>) { Object.assign(this.ui, patch); this.emit(); }
  toast(msg: string, tone: Toast["tone"] = "info", icon?: string) {
    const id = this.toastId++;
    this.ui.toasts = [...this.ui.toasts.slice(-3), { id, msg, tone, icon }];
    this.emit();
    setTimeout(() => { this.ui.toasts = this.ui.toasts.filter((t) => t.id !== id); this.emit(); }, 3200 + msg.length * 45);
  }
  card(c: Card) { this.ui.cards = [...this.ui.cards, c]; this.emit(); }
  nextCard() { this.ui.cards = this.ui.cards.slice(1); this.emit(); }
  open(panel: Panel, arg?: string) { this.ui.panel = panel; this.ui.panelArg = arg; this.emit(); }
  close() { this.ui.panel = null; this.ui.panelArg = undefined; this.ui.dialogue = null; this.emit(); }
  /** True when a menu, dialogue or card should stop the character from moving. */
  get busy() { return !!(this.ui.panel || this.ui.dialogue || this.ui.cards.length || this.ui.confirm || this.ui.phase !== "playing"); }
  onEvents: ((ev: GameEvent[]) => void) | null = null;
}
export const G = new Store();

/** Re-render whenever the store changes. */
export function useG(): Store {
  useSyncExternalStore(G.subscribe, () => G.version, () => 0);
  return G;
}
