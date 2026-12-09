import { RESULT_COMMENT_MAX_LENGTH } from "@/config/constants";

/** A polygon's comment on its results, by farm ID. */
export type ResultComments = Record<string, string>;

/** The comments without `farmId`'s; the same object when it had none. */
export const withoutComment = (
  comments: ResultComments,
  farmId: string
): ResultComments => {
  if (!(farmId in comments)) return comments;
  const rest = { ...comments };
  delete rest[farmId];
  return rest;
};

/** The comments with `farmId`'s set to `text`, trimmed and capped; an empty text deletes it. */
export const withComment = (
  comments: ResultComments,
  farmId: string,
  text: string
): ResultComments => {
  const trimmed = text.trim().slice(0, RESULT_COMMENT_MAX_LENGTH);
  if (!trimmed) return withoutComment(comments, farmId);
  return { ...comments, [farmId]: trimmed };
};
