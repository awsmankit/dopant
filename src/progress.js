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

/**
 * The chapter to open next: the first unfinished chapter after the furthest one the learner has
 * finished, so skipping a chapter you already know does not pin you to it. When nothing after it is
 * left, the first unfinished chapter anywhere. Optional chapters are passed over unless started.
 * `chapters` is the course in order, `records` the progress records by id. Null when all are done.
 */
export function nextChapter(chapters, records, isAvailable = () => true) {
  const open = chapters.filter((c) => isAvailable(c.id));
  const finished = (c) => !!records[c.id]?.complete;
  const candidate = (c) => !finished(c) && (!c.optional || chapterStatus(records[c.id]) === 'progress');
  let furthest = -1;
  open.forEach((c, i) => {
    if (finished(c)) furthest = i;
  });
  return open.slice(furthest + 1).find(candidate) ?? open.find(candidate) ?? open.find((c) => !finished(c)) ?? null;
}

/** Progress through one part: chapters done and needed (optional chapters do not count against it). */
export function partProgress(part, records, isAvailable = () => true) {
  const chapters = part.chapters.filter((c) => isAvailable(c.id));
  const needed = chapters.filter((c) => !c.optional);
  const done = needed.filter((c) => records[c.id]?.complete).length;
  return {
    done,
    total: needed.length,
    complete: needed.length > 0 && done === needed.length,
    remaining: needed.filter((c) => !records[c.id]?.complete),
  };
}

/** "Read a schematic" -> "read a schematic", leaving acronyms such as "RTL" alone. */
export function lowerFirst(text = '') {
  return /^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
}

/** "2", "2 and 3", "2, 3 and 5". */
export function joinNumbers(numbers) {
  if (numbers.length < 2) return numbers.join('');
  return `${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`;
}

/** The short form of a chapter title for buttons: the part before a colon. */
export function shortTitle(title) {
  return title.split(':')[0].trim();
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
