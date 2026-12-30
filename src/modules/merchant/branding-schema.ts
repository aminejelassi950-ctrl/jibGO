import { z } from "zod";
export const commissionVersion="2026-12-30-v1";
export const brandPhoto=z.string().min(30).max(420000).regex(/^[A-Za-z0-9+/]+={0,2}$/);
export const brandingReviewSchema=z.strictObject({
  name:z.string().trim().min(2).max(120),
  description:z.string().trim().min(5).max(300),
  logo:brandPhoto,
  cover:brandPhoto,
});
export const brandingSaveSchema=brandingReviewSchema.extend({
  action:z.literal("setupStore"),
  reviewToken:z.string().max(2000).min(1),
  acceptCommission:z.literal(true,"Vous devez accepter la commission JIBGO."),
});
export const brandImproveSchema=z.strictObject({kind:z.enum(["logo","cover"]),image:brandPhoto});
export const brandingFeedbackSchema=z.strictObject({
  improvedDescription:z.string().trim().min(5).max(300),
  logoFeedback:z.string().max(350),
  coverFeedback:z.string().max(350),
  warnings:z.array(z.string().max(350)).max(5),
});
export type BrandingInput=z.infer<typeof brandingReviewSchema>;
export type BrandingFeedback=z.infer<typeof brandingFeedbackSchema>&{reviewToken:string};
