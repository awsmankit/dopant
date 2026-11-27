// Learner progress, kept in the browser (localStorage). One record per chapter:
//   { visited, complete, lessons: { [lessonId]: true }, lessonsTotal,   // text and lessons chapters
//     stepIndex, done, predictions, log }                               // the interactive bench chapter
// Every write fires a 'dopant-progress' event so the header, landing page and tracker update at once.
import { useEffect, useState } from 'react';
import { ALL_CHAPTERS } from './course/curriculum.js';

const key = (id) => `chipcraft:v2:${id}`;
const EVENT = 'dopant-progress';

export function readProgress(id) {
  try {
    return JSON.parse(localStorage.getItem(key(id))) ?? {};
  } catch {
    return {};
  }
}

/** Merge `patch` into the chapter's record (or replace it when `replace` is set) and notify listeners. */
export function writeProgress(id, patch, { replace = false } = {}) {
  const next = replace ? patch : { ...readProgress(id), ...patch };
  try {
    localStorage.setItem(key(id), JSON.stringify(next));
  } catch {
    /* storage blocked: progress simply will not persist */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { id } }));
  return next;
}

/** 'done' | 'progress' | 'new'. Pure, so it can be tested. */
export function chapterStatus(p = {}) {
  if (p.complete) return 'done';
  const lessons = Object.values(p.lessons ?? {}).filter(Boolean).length;
  const steps = Object.values(p.done ?? {}).filter(Boolean).length;
  if (p.visited || lessons || steps || p.stepIndex > 0) return 'progress';
  return 'new';
}

/** Lessons ticked and the total known for the chapter (total is recorded when the chapter is opened). */
export function lessonCounts(p = {}) {
  return { done: Object.values(p.lessons ?? {}).filter(Boolean).length, total: p.lessonsTotal ?? null };
}

/** All chapters' records, kept fresh as progress changes anywhere in the app (and in other tabs). */
export function useAllProgress() {
  const read = () => Object.fromEntries(ALL_CHAPTERS.map((c) => [c.id, readProgress(c.id)]));
  const [all, setAll] = useState(read);
  useEffect(() => {
    const refresh = () => setAll(read());
    window.addEventListener(EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  return all;
}
