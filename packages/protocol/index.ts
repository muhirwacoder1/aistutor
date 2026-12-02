import { z } from "zod";

export const language = z.enum(["en", "rw", "both"]);
export type Language = z.infer<typeof language>;

export const turnInput = z.object({
  text: z.string().trim().min(1).max(500),
  language,
});

export const turnOutput = z.object({
  text: z.string().trim().min(1).max(600),
  source: z.string().min(1).max(150).nullable(),
  webSources: z.array(z.object({title:z.string(),url:z.string()})).optional(),
  visual: z.enum(["fraction-bars"]).nullable(),
});
export type TurnInput = z.infer<typeof turnInput>;
export type TurnOutput = z.infer<typeof turnOutput>;

export const reviewStatus = z.enum(["pending", "published"]);
export type ReviewStatus = z.infer<typeof reviewStatus>;

export const reviewItem = z.object({
  id: z.string(),
  title: z.string(),
  page: z.number().int().positive(),
  excerpt: z.string(),
  status: reviewStatus,
});
export type ReviewItem = z.infer<typeof reviewItem>;

export const pageInput = z.object({
  page: z.number().int().min(1).max(9999),
  text: z.string().trim().min(20).max(8000),
});
export const importMetadata = z.object({
  title: z.string().trim().min(2).max(110),
  language: z.enum(["en", "rw"]),
  firstPage: z.number().int().min(1).max(9999).default(1),
  authorized: z.literal(true),
});
export const extractiveEvidence = z.object({
  id: z.string(),
  title: z.string(),
  page: z.number().int().positive(),
  excerpt: z.string(),
  language: z.enum(["en", "rw"]),
});
export type Evidence = z.infer<typeof extractiveEvidence>;
