import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const notes = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/notes' }),
  schema: z
    .object({
      title: z.string().optional(),
      subtitle: z.string().optional(),
      updated: z.string().optional(),
      tags: z.array(z.string()).optional(),
      status: z.string().optional(),
      episode: z.union([z.string(), z.number()]).optional(),
    })
    .passthrough(),
});

export const collections = { notes };
