import { getCollection } from 'astro:content';
import { readFileSync } from 'node:fs';

/** Projects in the order they appear in projects.yaml (collections may be sorted by id). */
export async function getProjects() {
  const order = [...readFileSync('src/data/projects.yaml', 'utf8').matchAll(/^- id:\s*(\S+)/gm)].map((m) => m[1]);
  return (await getCollection('projects')).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

/** Published notes, newest first. Drafts are left out. */
export async function getNotes() {
  return (await getCollection('notes', (n) => !n.data.draft)).sort((a, b) => +b.data.date - +a.data.date);
}

export const longDate = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
