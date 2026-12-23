-- Built-in video samples switch to the original multi-shot ad films (2026-11-30).
-- Remove the interim motion clips shipped by 0047's release; keep any a reuse still references.
DELETE FROM inspiration_favorites
WHERE inspiration_id IN (
  'video-amber-atelier', 'video-lime-tonic', 'video-silicon-pulse', 'video-voltage-runner',
  'video-neon-red-coat', 'video-evening-mushroom-lamp', 'video-alpine-mirror-lake', 'video-maple-rain-tram'
);
DELETE FROM inspirations
WHERE workspace_id IS NULL
  AND id IN (
    'video-amber-atelier', 'video-lime-tonic', 'video-silicon-pulse', 'video-voltage-runner',
    'video-neon-red-coat', 'video-evening-mushroom-lamp', 'video-alpine-mirror-lake', 'video-maple-rain-tram'
  )
  AND NOT EXISTS (SELECT 1 FROM inspiration_reuses r WHERE r.inspiration_id = inspirations.id);
UPDATE inspirations
SET archived_at = '2026-11-30T00:00:00.000Z', updated_at = '2026-11-30T00:00:00.000Z'
WHERE workspace_id IS NULL
  AND archived_at IS NULL
  AND id IN (
    'video-amber-atelier', 'video-lime-tonic', 'video-silicon-pulse', 'video-voltage-runner',
    'video-neon-red-coat', 'video-evening-mushroom-lamp', 'video-alpine-mirror-lake', 'video-maple-rain-tram'
  );
