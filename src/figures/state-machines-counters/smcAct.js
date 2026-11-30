// Click and keyboard handlers shared by this chapter's figures.

/** Click and keyboard (Enter / Space) handlers for an SVG element that acts as a button. */
export function act(fn) {
  return {
    onClick: fn,
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn();
      }
    },
  };
}
