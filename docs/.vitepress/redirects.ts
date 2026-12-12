// The site used to have handwritten pages per primitive. Pages on GitHub Pages can't send HTTP
// redirects, so each old URL gets a small HTML page that redirects the browser (and tells search
// engines the canonical location). Paths are relative to the site root, without the base.
export const redirects: Record<string, string> = {
  'core/index': 'api/core/',
  'core/signals': 'api/core/functions/createSignal',
  'core/derived': 'api/core/functions/createDerived',
  'core/effects': 'api/core/functions/createEffect',
  'core/error-handling': 'guide/error-handling',
  'core/resources': 'api/core/functions/createResource',
  'core/stores': 'api/core/functions/createStore',
  'core/utilities': 'api/core/functions/batch',
  'react/index': 'guide/react',
  'react/reactor': 'api/react/functions/reactor',
  'react/use-signal': 'api/react/functions/useSignal',
  'react/use-derived': 'api/react/functions/useDerived',
  'react/use-signal-effect': 'api/react/functions/useSignalEffect',
  'examples/stopwatch': 'examples/',
  'examples/todo-list': 'examples/',
  'examples/async-data': 'examples/',
  'examples/composition': 'examples/',
};

export function redirectPage(target: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Redirecting…</title>
    <link rel="canonical" href="${target}" />
    <meta http-equiv="refresh" content="0; url=${target}" />
    <meta name="robots" content="noindex" />
  </head>
  <body>
    <p>This page has moved to <a href="${target}">${target}</a>.</p>
  </body>
</html>
`;
}
