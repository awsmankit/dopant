/** Activate on Enter or Space, for SVG groups with role="button". */
export const onActivate = (fn) => (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fn();
  }
};
