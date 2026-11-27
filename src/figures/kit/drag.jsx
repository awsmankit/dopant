import { useCallback, useRef } from 'react';
import { ui } from './theme.js';

// Direct manipulation for 2D (SVG) figures: grab a part of the drawing and move it.
//
//   <svg ref={svgRef} viewBox=...>
//     <DragHandle
//       svgRef={svgRef}
//       x={x(rl)} y={y(vout)}                  // where the handle is drawn, in viewBox units
//       axis="x"                               // 'x', 'y' or 'xy'
//       onDrag={({ x, y }) => ...}             // pointer position in viewBox units while dragging
//       label="Load resistance" valueText="100 kΩ"
//       onStep={(dir, big) => ...}             // arrow keys: dir = +1 / -1 (big when Shift held)
//     >
//       <circle r="8" fill={ui.accent} />      // optional custom look; a default knob is drawn otherwise
//     </DragHandle>
//   </svg>
//
// The handle has a large invisible hit area for touch, shows a grab cursor, captures the pointer so a
// fast drag never "drops" it, and is a focusable slider for keyboard and screen-reader users.

export function svgPoint(svg, clientX, clientY) {
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}

export function DragHandle({
  svgRef,
  x,
  y,
  axis = 'xy',
  onDrag,
  onStep,
  onDragEnd,
  label,
  valueText,
  hitRadius = 22,
  children,
}) {
  const dragging = useRef(false);

  const onPointerDown = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      dragging.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [],
  );
  const onPointerMove = useCallback(
    (e) => {
      if (!dragging.current || !svgRef.current) return;
      const p = svgPoint(svgRef.current, e.clientX, e.clientY);
      onDrag({ x: axis === 'y' ? x : p.x, y: axis === 'x' ? y : p.y });
    },
    [svgRef, onDrag, axis, x, y],
  );
  const end = useCallback(
    (e) => {
      if (!dragging.current) return;
      dragging.current = false;
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      onDragEnd?.();
    },
    [onDragEnd],
  );
  const onKeyDown = (e) => {
    if (!onStep) return;
    const dirs = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
    if (e.key in dirs) {
      e.preventDefault();
      onStep(dirs[e.key], e.shiftKey);
    }
  };

  return (
    <g
      transform={`translate(${x} ${y})`}
      className="fk-drag"
      style={{ cursor: 'grab', touchAction: 'none' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={onKeyDown}
      tabIndex={0}
      role="slider"
      aria-label={label}
      aria-valuetext={valueText}
    >
      <circle r={hitRadius} fill="transparent" />
      {children ?? (
        <>
          <circle r="11" fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
          <circle r="7" fill={ui.accent} stroke="#fff" strokeWidth="2" />
        </>
      )}
      <circle r="13" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
    </g>
  );
}

/** Makes a whole SVG element (a resistor body, a wire, a block) draggable with the same behaviour. */
export function useSvgDrag(svgRef, onDrag, onDragEnd) {
  const dragging = useRef(false);
  return {
    style: { cursor: 'grab', touchAction: 'none' },
    onPointerDown: (e) => {
      e.preventDefault();
      dragging.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e) => {
      if (dragging.current && svgRef.current) onDrag(svgPoint(svgRef.current, e.clientX, e.clientY));
    },
    onPointerUp: (e) => {
      dragging.current = false;
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      onDragEnd?.();
    },
  };
}
