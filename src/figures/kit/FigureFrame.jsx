// The frame every live figure renders inside. It keeps figures consistent: a title row, the stage, an
// optional controls area, a caption, a note when the model is illustrative, and a text description for
// readers who cannot see or use the drawing.
//
//   <FigureFrame
//     title="Two resistors as a voltage divider"
//     hint="Drag the orange dot along the curve."   // the one action to try, shown above the stage
//     kind="interactive" | "3d" | "animation" | "diagram"
//     controls={<Slider ... />}
//     caption="Drag the load resistance and watch the output sag."
//     illustrative="Layer thicknesses are exaggerated so every layer is visible."
//     description="Text that conveys what the figure shows, for screen readers and as a fallback."
//     aspect="16 / 9"            // stage aspect ratio for 3D; 2D figures can size themselves
//   >
//     {stage}
//   </FigureFrame>

const KIND_LABEL = { interactive: 'Interactive', '3d': '3D model', animation: 'Step-through', diagram: 'Diagram' };

export default function FigureFrame({
  title,
  hint,
  kind = 'interactive',
  controls,
  caption,
  illustrative,
  description,
  aspect,
  wide = false,
  children,
}) {
  return (
    <figure className={`fk-frame${wide ? ' fk-frame--wide' : ''}`}>
      <div className="fk-frame__head">
        <span className="fk-frame__title">{title}</span>
        <span className="fk-frame__kind">{KIND_LABEL[kind] ?? kind}</span>
      </div>
      {hint && <p className="fk-frame__hint">Try this: {hint}</p>}
      <div className="fk-frame__stage" style={aspect ? { aspectRatio: aspect } : undefined}>
        {children}
      </div>
      {controls && <div className="fk-frame__controls">{controls}</div>}
      {(caption || illustrative) && (
        <figcaption className="fk-frame__caption">
          {caption}
          {illustrative && <span className="fk-frame__note"> Illustrative model: {illustrative}</span>}
        </figcaption>
      )}
      {description && (
        <details className="fk-frame__desc">
          <summary>Text description</summary>
          <p>{description}</p>
        </details>
      )}
    </figure>
  );
}
