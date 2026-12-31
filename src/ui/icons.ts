import type { SpellType, WeaponType } from "@/types";

const icon = (content: string, size = 64): string =>
  `<svg viewBox="0 0 ${size} ${size}" fill="currentColor" aria-hidden="true">${content}</svg>`;

/** Rosa de los vientos cuya aguja es una espada: el emblema del juego. */
export const EMBLEM = icon(
  `<g fill="none" stroke="currentColor">
    <circle cx="50" cy="50" r="38" stroke-width="3.4"/>
    <circle cx="50" cy="50" r="31.5" stroke-width="0.9" opacity="0.75"/>
  </g>
  <g opacity="0.9">
    <path d="M50 50 58.5 58.5 73 73 41.5 58.5ZM50 50 41.5 41.5 27 27 58.5 41.5Z" opacity="0.55"/>
    <path d="M50 50 58.5 41.5 73 27 58.5 58.5ZM50 50 41.5 58.5 27 73 41.5 41.5Z" opacity="0.55"/>
    <path d="M94 50 57 45.6 57 54.4ZM6 50 43 45.6 43 54.4Z"/>
  </g>
  <path d="M50 1 54.6 11 54.6 63 45.4 63 45.4 11Z"/>
  <path d="M50 8V62" stroke="#0b0f18" stroke-opacity="0.45" stroke-width="1.3"/>
  <path d="M36 62.5C41 65.5 59 65.5 64 62.5L65.5 67.5C59 70.5 41 70.5 34.5 67.5Z"/>
  <path d="M47.4 69H52.6V85H47.4Z"/><path d="M50 84 54.4 89.5 50 97 45.6 89.5Z"/>`,
  100,
);

export const WEAPON_ICONS: Record<WeaponType, string> = {
  greatsword: icon(
    `<g transform="rotate(45 32 32)">
      <path d="M32-7 39.5 1.5V40H24.5V1.5Z"/>
      <path d="M32 3V37" stroke="#0b0f18" stroke-opacity="0.5" stroke-width="2.6"/>
      <path d="M24.5 12 21.5 15 24.5 18ZM39.5 12 42.5 15 39.5 18Z"/>
      <path d="M16 39 19 45.5H45L48 39 43.5 41H20.5Z"/>
      <path d="M29.4 46H34.6V60H29.4Z" opacity="0.85"/><circle cx="32" cy="64" r="4.6"/>
    </g>`,
  ),
  rapier: icon(
    `<g transform="rotate(45 32 32)">
      <path d="M32-9 33.5 3 34 43H30L30.5 3Z"/>
      <path d="M22 44C24 37.5 40 37.5 42 44L39 47.5H25Z"/>
      <path d="M30.2 47H33.8V61H30.2Z" opacity="0.85"/><circle cx="32" cy="63.5" r="3.1"/>
      <path d="M40.5 46.5C45 52 42 60 33.5 61.5" fill="none" stroke="currentColor" stroke-width="1.9"/>
      <path d="M19 42.5H45" stroke="currentColor" stroke-width="1.9"/>
    </g>`,
  ),
  wand: icon(
    `<path d="M12.5 55C17 47 22 45.5 26 38.5 28.5 34 31 33 35.5 28L39 31.5C34.5 36 34 38.5 29.8 42.4 24 48 20.5 51 16.5 58.5Z"/>
    <path d="M27.5 37.5C24 35 23.5 31.5 26 28.5M31.5 39C35.5 41.5 38.5 40.5 40.5 37.5" fill="none" stroke="currentColor" stroke-width="2.2"/>
    <path d="M44.5 9 52 19.5 44.5 32 37 19.5Z"/><path d="M44.5 9V32M37 19.5H52" stroke="#0b0f18" stroke-opacity="0.4" stroke-width="1.2"/>
    <path d="M33 27.5C33.5 32 36.5 35 41 35.5" fill="none" stroke="currentColor" stroke-width="2.4"/>
    <path d="M57 6 58.2 9.8 62 11 58.2 12.2 57 16 55.8 12.2 52 11 55.8 9.8ZM30 9 30.9 11.9 34 13 30.9 14.1 30 17 29.1 14.1 26 13 29.1 11.9ZM57 33 57.8 35.6 60.5 36.5 57.8 37.4 57 40 56.2 37.4 53.5 36.5 56.2 35.6Z"/>`,
  ),
};

export const SPELL_ICONS: Record<SpellType, string> = {
  projectile: icon(
    `<path d="M44 8 47.5 16.5 56 20 47.5 23.5 44 32 40.5 23.5 32 20 40.5 16.5Z"/>
    <path d="M36 28 10 54M40.5 33.5 24 50M30.5 23.5 14 40" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" opacity="0.8"/>`,
  ),
  fire: icon(
    `<path d="M33 5C36 17 50 23 50 39.5 50 51 42 59 32 59S14 51 14 40C14 31 19.5 27 22 20 25.5 23 26.5 26.5 26.5 30 31 24 34 16 33 5Z"/>
    <path d="M32.5 32C34 38 39.5 40 39.5 47 39.5 52 36 55 32 55S24.5 52 24.5 47.500C24.5 42 31 39 32.5 32Z" fill="#0b0f18" fill-opacity="0.42"/>`,
  ),
  electricity: icon(`<path d="M38 4 14 36H29L24 60 50 26H34.5Z"/>`),
  heal: icon(
    `<path d="M32 58C14 44 8 33 11.5 22.5 14.5 13.5 26 12 32 21 38 12 49.5 13.5 52.5 22.5 56 33 50 44 32 58Z"/>
    <path d="M29 26H35V34H43V40H35V48H29V40H21V34H29Z" fill="#0b0f18" fill-opacity="0.5"/>`,
  ),
};

/** Frasco de cristal con el líquido dentro: no se parece a ningún hechizo. */
export const POTION_ICON = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M26 5H38V9.500L36 11.500V22C46 25.5 52 33 52 42 52 53 43 59.5 32 59.500S12 53 12 42C12 33 18 25.5 28 22V11.500L26 9.500Z"
    fill="rgba(233, 241, 245, 0.16)" stroke="#f4ebd6" stroke-width="2.6" stroke-linejoin="round"/>
  <path class="potion-liquid" d="M16.5 39C22 36 27 42 33 39.5 39 37 43 41 47.6 39 49 49 42 55.5 32 55.500S15 49 16.5 39Z"/>
  <path d="M20 40C20.5 34 24 29.5 29.5 27.5" fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M24.5 4H39.5" stroke="#b08a50" stroke-width="5" stroke-linecap="round"/></svg>`;

/** Llama en un rombo: la experiencia. */
export const EXPERIENCE_ICON = icon(
  `<path d="M32 3 57 32 32 61 7 32Z" fill="none" stroke="currentColor" stroke-width="3.4"/>
  <path d="M33 14C35 22 43 25.5 43 35 43 42.5 38 47.5 32 47.500S21 42.5 21 35.500C21 30 24.5 27.5 26 23 28.5 25 29 27 29 29.5 32 25.5 33.5 20.5 33 14Z"/>`,
);
