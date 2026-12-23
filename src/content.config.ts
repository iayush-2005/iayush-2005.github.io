import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

const link = z.strictObject({ label: z.string(), url: z.url() });

const projects = defineCollection({
  loader: file('src/data/projects.yaml'),
  schema: z.strictObject({
    id: z.string().regex(/^[a-z0-9-]+$/, 'use lower-case letters, digits and dashes'),
    name: z.string(),
    tagline: z.string(),
    summary: z.string(),
    status: z.string(),
    problem: z.string(),
    built: z.array(z.string()).min(1),
    tech: z.array(z.string()).min(1),
    proof: z.array(z.strictObject({ label: z.string(), detail: z.string(), url: z.url().optional() })).min(1),
    links: z.array(link).min(1),
    limits: z.array(z.string()).optional(),
    demo: z.enum(['sort', 'guard']).optional(),
    checks: z.string().optional(),
    image: z
      .strictObject({ light: z.string(), dark: z.string().optional(), width: z.number(), height: z.number(), alt: z.string() })
      .optional(),
    terminal: z.strictObject({ caption: z.string(), text: z.string() }).optional(),
  }),
});

const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: 'src/content/notes' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { projects, notes };
