import classicSmall from './tpl-christmas-classic-480.webp';
import classicLarge from './tpl-christmas-classic-800.webp';
import neonSmall from './tpl-christmas-neon-480.webp';
import neonLarge from './tpl-christmas-neon-800.webp';
import tetSmall from './tpl-tet-480.webp';
import tetLarge from './tpl-tet-800.webp';
import weddingSmall from './tpl-wedding-480.webp';
import weddingLarge from './tpl-wedding-800.webp';

export interface TemplateArtwork {
  src: string;
  srcset: string;
}

function thumbnail(small: string, large: string): TemplateArtwork {
  return { src: small, srcset: `${small} 480w, ${large} 800w` };
}

export const classicArtwork = thumbnail(classicSmall, classicLarge);
export const neonArtwork = thumbnail(neonSmall, neonLarge);
export const tetArtwork = thumbnail(tetSmall, tetLarge);
export const weddingArtwork = thumbnail(weddingSmall, weddingLarge);
