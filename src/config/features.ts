/**
 * Switches for features that need a backend before they can ship.
 *
 * clubPosting: Rider Club posts, comments and likes are stored only on the rider's own phone,
 * so nobody else can see them, and open posting would bring in Apple's moderation rules
 * (Guideline 1.2: filtering, reporting, blocking and a way to act on reports within 24 hours).
 * Keep this off until posts are stored on a server and moderated.
 */
export const FEATURES = {
  clubPosting: false,
} as const;
