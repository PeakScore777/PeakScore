"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  DEFAULT_OMEGAX_TUTOR,
  OMEGAX_TUTORS,
  OMEGAX_TUTOR_STORAGE_KEY,
  getOmegaXTutor,
  readStoredOmegaXTutor,
  storeOmegaXTutor,
  type OmegaXTutor,
  type OmegaXTutorId,
} from "@/lib/ai/omegax-tutor-cards";

const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (event: StorageEvent) => { if (event.key === null || event.key === OMEGAX_TUTOR_STORAGE_KEY) onChange(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(onChange); window.removeEventListener("storage", onStorage); };
}

const readClient = (): OmegaXTutorId => readStoredOmegaXTutor(window.localStorage);
const readServer = (): OmegaXTutorId => DEFAULT_OMEGAX_TUTOR;

/** The tutor the student picked (browser-local); the default until the page is in the browser. */
export function useOmegaXTutor(): [OmegaXTutor, (id: OmegaXTutorId) => void] {
  const id = useSyncExternalStore(subscribe, readClient, readServer);
  const choose = useCallback((next: OmegaXTutorId) => {
    storeOmegaXTutor(window.localStorage, next);
    listeners.forEach((listener) => listener());
  }, []);
  return [getOmegaXTutor(id), choose];
}

/** Two cards, one per tutor: the drawing, the name and how they teach. */
export function OmegaXTutorPicker() {
  const [tutor, choose] = useOmegaXTutor();
  return (
    <fieldset className="mx-auto mt-9 w-full max-w-3xl text-left">
      <legend className="mb-3 w-full text-center text-xs font-semibold uppercase tracking-[0.18em] text-[#b0aaa1]">Elige a tu profe</legend>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {OMEGAX_TUTORS.map((item) => {
          const picked = item.id === tutor.id;
          return (
            <label
              key={item.id}
              className="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border-2 bg-white transition focus-within:ring-2 focus-within:ring-offset-2"
              style={{ borderColor: picked ? item.accent : "#eee9e2", ["--tw-ring-color" as string]: item.accent }}
            >
              <input type="radio" name="omegax-tutor" value={item.id} checked={picked} onChange={() => choose(item.id)} className="sr-only" />
              <span className="flex aspect-[5/4] items-end justify-center overflow-hidden" style={{ background: item.tint }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- small local SVG, no optimisation needed */}
                <img src={item.image} alt="" width={360} height={428} className="h-full w-auto translate-y-2 object-contain transition group-hover:scale-[1.03]" />
              </span>
              <span className="px-3 py-3 sm:px-4">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-base font-semibold text-[#33302c]">{item.name}</span>
                  {picked ? <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white" style={{ background: item.accent }}>Tu profe</span> : null}
                </span>
                <span className="mt-0.5 block text-xs font-medium" style={{ color: item.accent }}>{item.tagline}</span>
                <span className="mt-1.5 hidden text-xs leading-5 text-[#8b857d] sm:block">{item.personality}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Small round portrait of the chosen tutor, for the class screen. */
export function OmegaXTutorAvatar({ size = 40 }: { size?: number }) {
  const [tutor] = useOmegaXTutor();
  return (
    <span
      className="inline-flex shrink-0 items-end justify-center overflow-hidden rounded-full border-2"
      style={{ width: size, height: size, borderColor: tutor.accent, background: tutor.tint }}
      title={tutor.name}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- small local SVG */}
      <img src={tutor.image} alt={`Tu profe ${tutor.name}`} className="h-[118%] w-auto max-w-none translate-y-[6%] object-cover object-top" />
    </span>
  );
}
