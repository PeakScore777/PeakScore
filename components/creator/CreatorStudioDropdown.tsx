"use client";

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export type CreatorStudioDropdownOption = {
  value: string;
  label: string;
};

type Props = {
  value: string;
  options: CreatorStudioDropdownOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  side?: "top" | "bottom";
  minWidth?: number;
  compact?: boolean;
};

export default function CreatorStudioDropdown({
  value,
  options,
  onChange,
  ariaLabel,
  side = "bottom",
  minWidth = 220,
  compact = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value) ?? options[0];

  return (
    <div className="relative inline-flex">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={
          "group inline-flex h-10 items-center justify-between gap-3 rounded-xl border border-[#3b4540] bg-gradient-to-b from-[#222925] to-[#191f1b] px-3.5 text-left text-xs font-semibold text-[#e7ede8] shadow-[inset_0_1px_0_rgba(255,255,255,.045),0_3px_10px_rgba(0,0,0,.14)] outline-none transition-all hover:border-[#53675a] hover:from-[#28322b] hover:to-[#202822] focus-visible:ring-2 focus-visible:ring-[#315d83]/70 " +
          (compact ? "min-w-[74px]" : "")
        }
        style={{ minWidth }}
      >
        <span className="truncate">{selected?.label ?? ""}</span>
        <ChevronDown className={"h-4 w-4 shrink-0 text-[#99a89e] transition-transform duration-200 group-hover:text-[#dce7df] " + (open ? "rotate-180" : "")} />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Cerrar opciones"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[70] cursor-default"
          />
          <div
            role="listbox"
            aria-label={ariaLabel}
            className={
              "absolute z-[80] max-h-[min(320px,55vh)] w-full min-w-[190px] overflow-y-auto rounded-xl border border-[#39463e] bg-[#171d19] p-1.5 shadow-[0_18px_45px_rgba(0,0,0,.48),inset_0_1px_0_rgba(255,255,255,.035)] ring-1 ring-black/20 " +
              (side === "top" ? "bottom-full mb-2" : "top-full mt-2")
            }
            style={{ minWidth }}
          >
            {options.map((option) => {
              const active = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={
                    "flex min-h-9 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-xs transition-colors " +
                    (active
                      ? "bg-[#1d3550] font-semibold text-[#edf5ff]"
                      : "font-medium text-[#c2ccc4] hover:bg-[#252e28] hover:text-white")
                  }
                >
                  <span className="truncate">{option.label}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#a9c6e4]" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
