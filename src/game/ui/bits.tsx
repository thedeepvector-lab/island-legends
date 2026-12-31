"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { G } from "../core/store";
import { gameRef } from "../engine/game";
import { ITEMS } from "@/shared/items";

export const click = () => gameRef.current?.sfx("click");

export function Panel({ title, icon, children, narrow, onClose }: { title: string; icon?: string; children: ReactNode; narrow?: boolean; onClose?: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.focus(); }, []); // keyboard users land inside the panel
  return (
    <div className="veil" onPointerDown={(e) => { if (e.target === e.currentTarget) (onClose ?? (() => G.close()))(); }}>
      <section ref={ref} tabIndex={-1} style={{ outline: "none" }} className={`panel${narrow ? " narrow" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h2>{icon ? `${icon} ` : ""}{title}</h2>
          <button className="x" aria-label="Close" onClick={() => (onClose ?? (() => G.close()))()}>✕</button>
        </header>
        <div className="body">{children}</div>
      </section>
    </div>
  );
}
export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {options.map((o) => <button key={o.id} role="tab" className="tab" aria-selected={value === o.id} onClick={() => { click(); onChange(o.id); }}>{o.label}</button>)}
    </div>
  );
}
export function ItemTile({ item, qty, selected, onClick }: { item: string; qty?: number; selected?: boolean; onClick?: () => void }) {
  const d = ITEMS[item];
  return (
    <button className={`tile r-${d?.rarity ?? "Common"}${selected ? " sel" : ""}`} onClick={onClick} title={d?.name} aria-label={`${d?.name ?? item}${qty ? `, ${qty}` : ""}`}>
      {d?.icon ?? "❔"}{qty && qty > 1 ? <u>{qty}</u> : null}
    </button>
  );
}
export function Stepper({ value, min = 1, max, onChange }: { value: number; min?: number; max: number; onChange: (v: number) => void }) {
  return (
    <span className="stepper">
      <button aria-label="Less" onClick={() => onChange(Math.max(min, value - 1))}>−</button><b>{value}</b>
      <button aria-label="More" onClick={() => onChange(Math.min(max, value + 1))}>+</button>
      <button aria-label="Maximum" onClick={() => onChange(Math.max(min, max))} style={{ width: "auto", padding: "0 6px" }}>max</button>
    </span>
  );
}
export const Toggle = ({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) => (
  <button className="toggle" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />
);
