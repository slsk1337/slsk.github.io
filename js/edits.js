/* Every edit on the site, in one place. Add a new one here and it appears on Tutorials and Watch.
   file:   name on the video host     poster: assets/poster/<id>.webp
   turn:   true for clips exported sideways, so Watch shows them upright */
window.EDITS = {
  base: 'https://pub-32fafbd50ecc4342bfdff8ec680aa694.r2.dev/separate%20videos/',
  cats: { all: 'All edits', anime: 'Anime edits', color: 'Color grading', transitions: 'Transitions', vfx: 'VFX & motion' },
  list: [
    { id: 'bluelock',  name: 'Blue Lock', kind: 'Sports anime', file: 'bluelock.mp4',  cats: ['transitions'] },
    { id: 'xuet',      name: 'Glitchy',   kind: 'PUBG edit',    file: 'xuet.MP4',      cats: ['anime', 'vfx'] },
    { id: 'vibe',      name: 'Vibe',      kind: 'Mood edit',    file: 'vibe.mp4',      cats: ['color'] },
    { id: 'she',       name: 'She',       kind: 'Cinematic',    file: 'she.MP4',       cats: ['anime', 'transitions'] },
    { id: 'pubg',      name: 'PUBG',      kind: 'Gaming',       file: 'pubg.MP4',      cats: ['vfx'] },
    { id: 'popular',   name: 'Popular',   kind: 'Trending',     file: 'popular.mp4',   cats: ['color'] },
    { id: 'heartbeat', name: 'Heartbeat', kind: 'Anime edit',   file: 'heartbeat.MP4', cats: ['anime'] },
    { id: 'hashira',   name: 'Hashira',   kind: 'Demon Slayer', file: 'hashira.MP4',   cats: ['anime'] },
    { id: 'rengoku',   name: 'Rengoku',   kind: 'Demon Slayer', file: 'Rengoku.MP4',   cats: ['anime'], turn: true },
    { id: 'edit1',     name: 'Hunter x Hunter', kind: 'Anime edit', file: '../edit1.mp4', cats: ['anime', 'vfx'] }
  ]
};
