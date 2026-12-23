-- The built-in inspiration samples were replaced by a new original set (2026-11-28).
-- Retire the previous shared samples; rows stay because reuses and favorites reference them.
UPDATE inspirations
SET archived_at = '2026-11-28T00:00:00.000Z', updated_at = '2026-11-28T00:00:00.000Z'
WHERE workspace_id IS NULL
  AND archived_at IS NULL
  AND id IN (
    'botanical-serum', 'amber-perfume', 'studio-headphones', 'citrus-drink',
    'sculptural-lamp', 'trail-sneaker', 'matcha-ritual', 'leather-bag',
    'video-botanical-serum', 'video-amber-perfume', 'video-studio-headphones', 'video-citrus-drink',
    'video-sculptural-lamp', 'video-trail-sneaker', 'video-matcha-ritual', 'video-leather-bag'
  );
