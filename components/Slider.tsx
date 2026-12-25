"use client";

import { useId } from "react";

type Props = {
  label: string; value: number; min: number; max: number; step: number; unit?: string;
  disabled?: boolean; onChange: (value: number) => void;
};

export default function Slider({ label, value, min, max, step, unit = "", disabled, onChange }: Props) {
  const id = useId();
  const set = (text: string) => {
    const number = Number(text);
    if (text !== "" && Number.isFinite(number)) onChange(Math.min(max, Math.max(min, number)));
  };
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <span>
        <input
          key={value} type="number" aria-label={`${label}, exact value`} defaultValue={value}
          min={min} max={max} step={step} disabled={disabled}
          onBlur={(e) => set(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") set(e.currentTarget.value); }}
        />
        {unit}
      </span>
      <input id={id} type="range" value={value} min={min} max={max} step={step} disabled={disabled} onChange={(e) => set(e.target.value)} />
    </div>
  );
}
