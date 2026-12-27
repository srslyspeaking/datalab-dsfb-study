Battle arena image slots
========================
Put your own sprite images (PNG or animated GIF, transparent background, pixel art looks best) in this folder,
then set their names in src/lib/config.ts → SPRITE_FILES, for example:

  export const SPRITE_FILES = { hero: 'sprites/hero.gif', foe1: 'sprites/slime.png', foe2: 'sprites/golem.png', foe3: 'sprites/boss.gif' }

hero = player character (faces right); foe1 / foe2 / foe3 = easy / medium / hard monster (faces left).
Only use images you made yourself or are allowed to use: the site is public.
