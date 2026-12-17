/**
 * Fast local static assets for built-in lounge games.
 * Avoids external image latency and prevents storing/loading large blobs from MongoDB.
 */

export const LOCAL_GAME_IMAGES = {
  snooker: '/images/games/snooker.jpg',
  pool: '/images/games/8-ball-pool.jpg',
  ps5: '/images/games/ps5-pod.webp',
  chess: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=900&q=80',
  massage: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=900&q=80'
};

export const resolveGameImage = (game) => {
  if (!game) return LOCAL_GAME_IMAGES.pool;

  const slug = String(game.slug || '').toLowerCase();
  const name = String(game.name || '').toLowerCase();
  const rawCover = String(game.coverImage || '').trim();

  if (slug.includes('ps5') || name.includes('ps5') || name.includes('playstation')) {
    return LOCAL_GAME_IMAGES.ps5;
  }
  if (slug.includes('8-ball') || slug.includes('pool') || name.includes('8-ball') || name.includes('pool')) {
    return LOCAL_GAME_IMAGES.pool;
  }
  if (slug.includes('snooker') || name.includes('snooker')) {
    return LOCAL_GAME_IMAGES.snooker;
  }

  // Never render slow inline base64 blobs stored by legacy uploads
  if (!rawCover || rawCover.startsWith('data:image/')) {
    if (slug.includes('chess') || name.includes('chess')) return LOCAL_GAME_IMAGES.chess;
    if (slug.includes('massage') || name.includes('massage')) return LOCAL_GAME_IMAGES.massage;
    return LOCAL_GAME_IMAGES.pool;
  }

  return rawCover;
};
