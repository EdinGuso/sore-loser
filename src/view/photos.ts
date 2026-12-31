/** The file in src/photos for an arena, made by scripts/photos.ts. */
export const photoFile = (arena: string): string => `${arena.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.webp`;
