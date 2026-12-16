// The names the game must never use (Microsoft's, and its solitaire games' feature names).
export const BANNED = [
  /microsoft/i,
  /microsoft\s+solitaire/i,
  /solitaire\s+collection/i,
  /daily\s+challenges?/i,
  /star\s+club/i,
  /premium\s+edition/i,
  /\bx\s*box\b/i,
  /\bachievements?\b/i, // (Phase 5: an Xbox feature name)
];
