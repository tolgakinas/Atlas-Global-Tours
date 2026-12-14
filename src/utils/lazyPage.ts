import React from 'react';

type PageModule = Record<string, unknown>;

export type LazyPage<P> = React.LazyExoticComponent<React.ComponentType<P>> & {
  /** Starts (or reuses) the download of the page's code. */
  preload: () => Promise<unknown>;
};

/**
 * React.lazy for a page exported by name, plus a preload() that starts the
 * download early (for the landing page, or when a link is likely to be used).
 */
export function lazyPage<M extends PageModule, K extends keyof M & string>(
  loader: () => Promise<M>,
  exportName: K
): LazyPage<M[K] extends React.ComponentType<infer P> ? P : never> {
  let pending: Promise<M> | null = null;
  const load = () => {
    if (!pending) {
      pending = loader().catch((error) => {
        pending = null; // allow a retry after a failed download
        throw error;
      });
    }
    return pending;
  };
  const component = React.lazy(async () => ({
    default: (await load())[exportName] as React.ComponentType<any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  })) as unknown as LazyPage<M[K] extends React.ComponentType<infer P> ? P : never>;
  component.preload = load;
  return component;
}
