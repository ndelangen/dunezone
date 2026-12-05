/** The publisher serves these public resources inside the current server request. */
export type PublicPageRequestContext = {
  arrakisBoardFetch?: (revision: string) => Promise<Response | null>;
  publishedRulebookFetch?: (href: string) => Promise<Response>;
};
