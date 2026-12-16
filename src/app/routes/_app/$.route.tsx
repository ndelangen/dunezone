import { createFileRoute, notFound } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/$')({
  ssr: true,
  /* The loader only answers 404: kept in the route definition, it needs no extra request before it does. */
  codeSplitGroupings: [['component']],
  loader: () => {
    throw notFound({ routeId: '/_app' });
  },
});
