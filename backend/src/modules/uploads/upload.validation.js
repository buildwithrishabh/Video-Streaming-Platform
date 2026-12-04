import { z } from "zod";

export const initSchema = z.object({
  title: z.string().min(1).max(150),
  description: z.string().max(2000).optional(),
  visibility: z.enum(["public", "private", "unlisted"]).default("private"),
  fileSizeBytes: z.number().int().positive(),
  mimeType: z.string(),
});

export const presignSchema = z.object({
  partNumbers: z.array(z.number().int().positive()).max(50),
});

export const confirmPartSchema = z.object({
  partNumber: z.number().int().positive(),
  eTag: z.string().min(1),
});

export const completeSchema = z.object({
  parts: z.array(
    z.object({
      partNumber: z.number().int().positive(),
      eTag: z.string().min(1),
    }),
  ),
});
