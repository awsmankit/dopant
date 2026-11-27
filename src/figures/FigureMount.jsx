import { Component, lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { loadRegistry } from './registry.js';
import { figurePlaceholderHtml } from '../content/markdown.js';

class FigureErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    console.error(`[figures] figure "${this.props.id}" crashed:`, error);
  }
  render() {
    if (this.state.error) return this.props.fallback;
    return this.props.children;
  }
}

const lazyCache = new Map();
function lazyFor(entry) {
  if (!lazyCache.has(entry.id)) lazyCache.set(entry.id, lazy(entry.load));
  return lazyCache.get(entry.id);
}

/** Shows the live figure for `figure.id` if one is registered, otherwise the "drawing planned" placeholder. */
export default function FigureMount({ figure }) {
  const [registry, setRegistry] = useState(null);
  useEffect(() => {
    let cancelled = false;
    loadRegistry().then((r) => !cancelled && setRegistry(r));
    return () => {
      cancelled = true;
    };
  }, []);

  const placeholder = useMemo(
    () => <div className="figure-slot" dangerouslySetInnerHTML={{ __html: figurePlaceholderHtml(figure) }} />,
    [figure],
  );

  const entry = registry?.[figure.id];
  if (!registry || !entry) return placeholder;
  const Live = lazyFor(entry);
  return (
    <FigureErrorBoundary id={figure.id} fallback={placeholder}>
      <Suspense fallback={<div className="fk-loading">Loading figure: {entry.title}…</div>}>
        <Live spec={figure} />
      </Suspense>
    </FigureErrorBoundary>
  );
}
