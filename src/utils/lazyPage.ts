import React from 'react';

type PageModule = Record<string, unknown>;

export type LazyPage<P> = React.FC<P> & {
  /** Starts (or reuses) the download of the page's code. */
  preload: () => Promise<unknown>;
};

/**
 * React.lazy for a page exported by name, plus a preload() that starts the
 * download early (for the landing page, or when a link is likely to be used).
 * A page whose code is already here renders at once: React.lazy would show the
 * loading fallback for a moment even then.
 */
export function lazyPage<M extends PageModule, K extends keyof M & string>(
  loader: () => Promise<M>,
  exportName: K
): LazyPage<M[K] extends React.ComponentType<infer P> ? P : never> {
  type Props = M[K] extends React.ComponentType<infer P> ? P : never;
  let pending: Promise<M> | null = null;
  let loaded: React.ComponentType<any> | null = null; // eslint-disable-line @typescript-eslint/no-explicit-any
  const load = () => {
    if (!pending) {
      pending = loader()
        .then((module) => {
          loaded = module[exportName] as React.ComponentType<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
          return module;
        })
        .catch((error) => {
          pending = null; // allow a retry after a failed download
          throw error;
        });
    }
    return pending;
  };
  const Lazy = React.lazy(async () => ({
    default: (await load())[exportName] as React.ComponentType<any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  }));
  const Page: React.FC<Props> = (props) => {
    // Chosen once per visit to the page, so it is not mounted again when the code arrives.
    const [Component] = React.useState<React.ComponentType<any>>(() => loaded ?? Lazy); // eslint-disable-line @typescript-eslint/no-explicit-any
    return React.createElement(Component, props as object);
  };
  return Object.assign(Page, { preload: load });
}
