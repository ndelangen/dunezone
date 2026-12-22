import { BLOG_POST_PAGES } from './blogPostSlugs.ts';
import { MEDIA_PUBLIC_PAGES, RECORDLESS_PUBLIC_PAGES, TOOL_PAGES, TUTORIAL_PAGES } from './recordlessPublicPages.ts';

/**
 * Public pages besides the homepage that show no stored data, so the build prerenders each to `<path>/index.html`.
 * The Worker serves such a file in place of a server render (`prerenderedPageFile`);
 * a page not listed here keeps rendering on request.
 * The glossary stays out because it embeds the saved Arrakis board.
 */
export const STATIC_PAGES: string[] = [
  ...RECORDLESS_PUBLIC_PAGES.filter((page) => page !== '/glossary'),
  ...TOOL_PAGES,
  ...BLOG_POST_PAGES,
  ...TUTORIAL_PAGES,
  ...MEDIA_PUBLIC_PAGES,
];
