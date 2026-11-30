// The time estimates and "where am I" helpers behind the roadmap and the home page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_CHAPTERS, PARTS } from '../course/curriculum.js';
import { parseFrontmatter } from '../content/frontmatter.js';
import {
  CHAPTER_MINUTES, anHourFrom, chapterRange, currentPartIndex, nextChapter, partEntry, studyHours,
} from './coursePlan.js';

const contentDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'content');

test('every chapter has reading minutes, copied exactly from its front matter', () => {
  assert.deepEqual(Object.keys(CHAPTER_MINUTES).sort(), ALL_CHAPTERS.map((c) => c.id).sort());
  for (const { id } of ALL_CHAPTERS) {
    const file = join(contentDir, `${id}.md`);
    if (!existsSync(file)) continue; // the interactive chapter: its estimate is set in coursePlan.js
    const { meta } = parseFrontmatter(readFileSync(file, 'utf8'));
    assert.equal(CHAPTER_MINUTES[id], Number(meta.minutes), `${id}: set CHAPTER_MINUTES['${id}'] to ${meta.minutes}`);
  }
});

test('study hours are reading time times three', () => {
  assert.equal(studyHours(['big-picture']), (15 * 3) / 60);
});

test('the first hour runs from chapter 1 until the reading reaches an hour', () => {
  const hour = anHourFrom();
  assert.equal(hour.first.number, 1);
  assert.ok(hour.minutes >= 60);
  assert.ok(hour.minutes - (CHAPTER_MINUTES[hour.last.id]) < 60, 'stops as soon as it reaches an hour');
  assert.equal(chapterRange(hour), `chapters 1–${hour.last.number}`);
  const last = ALL_CHAPTERS.at(-1);
  assert.equal(chapterRange(anHourFrom(last.id)), `chapter ${last.number}`);
});

test('the current part follows saved progress', () => {
  const all = () => true;
  const records = (n) => Object.fromEntries(ALL_CHAPTERS.slice(0, n).map((c) => [c.id, { complete: true }]));
  assert.equal(currentPartIndex({}, all), 0, 'Start here when nothing is done');
  assert.equal(nextChapter(records(12), all).number, 13);
  assert.equal(currentPartIndex(records(12), all), ALL_CHAPTERS[12].partIndex);
  assert.equal(currentPartIndex(records(ALL_CHAPTERS.length), all), PARTS.length - 1, 'last part when all are done');
  assert.equal(partEntry(PARTS[1], records(12), all).id, ALL_CHAPTERS[12].id, 'next chapter inside the part');
  assert.equal(partEntry(PARTS[2], records(12), all).id, PARTS[2].chapters[0].id, 'first chapter of an untouched part');
});

test('a part counts its project until every chapter in it is done', async () => {
  const { partHours, PROJECT_HOURS, studyHours } = await import('./coursePlan.js');
  const { PARTS } = await import('../course/curriculum.js');
  const build = PARTS.find((p) => p.id === 'build');
  const ids = build.chapters.map((c) => c.id);
  assert.equal(partHours(build), studyHours(ids) + PROJECT_HOURS.build);
  assert.equal(partHours(build, (id) => id !== ids[0]), studyHours([ids[0]]) + PROJECT_HOURS.build);
  assert.equal(partHours(build, () => true), 0);
  for (const p of PARTS) assert.ok(PROJECT_HOURS[p.id] > 0, `${p.id} has a project estimate`);
});
