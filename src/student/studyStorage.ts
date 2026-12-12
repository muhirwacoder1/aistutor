import { useEffect, useRef, useState } from "react";
import { course, grade, type Workspace } from "../model";

export function studyKey(w: Workspace, area: string) {
  return JSON.stringify([
    "tr-study-v1",
    w.sample ? "preview" : w.learnerId,
    w.school,
    grade,
    course,
    area,
  ]);
}

export function useStudyState<T>(
  key: string,
  initial: () => T,
  onDevice: boolean,
) {
  const store = () => (onDevice ? window.localStorage : window.sessionStorage);
  function load(fallback: T) {
    const raw = store().getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  }
  const [value, setValue] = useState<T>(() => {
    const fallback = initial();
    try {
      return load(fallback);
    } catch {
      return fallback;
    }
  });
  const [saved, setSaved] = useState(true);
  const latest = useRef(value),
    base = useRef(value),
    pending = useRef(0),
    failed = useRef(false);

  useEffect(() => {
    if (!onDevice) return;
    function changed(event: StorageEvent) {
      if (event.key !== key || pending.current || failed.current) return;
      try {
        latest.current = load(base.current);
        setValue(latest.current);
      } catch {
        setSaved(false);
      }
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [key, onDevice]);

  function update(change: (old: T) => T) {
    // Keep typing immediate while serializing edits from other signed-in tabs.
    const optimistic = change(latest.current);
    latest.current = optimistic;
    setValue(optimistic);
    pending.current++;
    function commit() {
      try {
        const next = failed.current ? optimistic : change(load(base.current));
        store().setItem(key, JSON.stringify(next));
        base.current = next;
        failed.current = false;
        setSaved(true);
        if (pending.current === 1) {
          latest.current = next;
          setValue(next);
        }
      } catch {
        failed.current = true;
        setSaved(false);
      } finally {
        pending.current--;
      }
    }
    if (onDevice && navigator.locks)
      void navigator.locks.request(key, commit).catch(() => commit());
    else commit();
  }
  return [value, update, saved] as const;
}
