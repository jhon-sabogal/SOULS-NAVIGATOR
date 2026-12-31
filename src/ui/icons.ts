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
    `<g transform="translate(3 3.5) scale(0.88) rotate(45 32 32)">
      <path d="M22-1 42-12V13L39.5 15.5 42 18V41H22V24L24.5 21.5 22 19Z"/>
      <path d="M27.5 4V38M34 10 31 20M36 24 33.5 32" fill="none" stroke="#0b0f18" stroke-opacity="0.5" stroke-width="2"/>
      <path d="M17 42H47V47.500H17Z"/>
      <path d="M29 48.500H35V67H29Z" opacity="0.85"/><path d="M27.5 68H36.500V72H27.500Z"/>
    </g>`,
  ),
  rapier: icon(
    `<path d="M56 4C52 22 41 33 24.5 43.500L21.3 40C36 30 47 19 56 4Z"/>
    <path d="M55 7C49 21 38 31 24 41" fill="none" stroke="#0b0f18" stroke-opacity="0.45" stroke-width="1.2"/>
    <circle cx="19" cy="38.5" r="3.5"/><circle cx="25.5" cy="45.5" r="3.5"/><circle cx="25" cy="38.8" r="3"/>
    <path d="M20.5 41 23.5 44.2 10.5 57.5 7 54Z" opacity="0.85"/>
    <path d="M17.5 43.5 21 47M13.7 47.3 17.2 50.800M10 51 13.5 54.5" stroke="#0b0f18" stroke-opacity="0.6" stroke-width="1.6"/>`,
  ),
  wand: icon(
    `<path d="M8 61C10 53 16 50 19 43.5 21.5 38 27 36 31.5 30.500L35.5 34C32 39.5 26.5 41 23.5 46.5 20 53 14.5 55 11.5 62Z"/>
    <path d="M32 32C27.5 25 30 15 38 9M34 33.500C41.5 37 51 33 55.5 25M33 32C32 27 33 23 35.5 20" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M45.5 11 51.5 18.5 45 28.5 36.5 29.5 36.5 20Z"/>
    <path d="M45.5 11 43 20.5 36.5 29.500M43 20.5 51.5 18.500M43 20.5 36.5 20" fill="none" stroke="#0b0f18" stroke-opacity="0.45" stroke-width="1.2"/>
    <path d="M21 41C17.5 38 17 34 19 31" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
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
