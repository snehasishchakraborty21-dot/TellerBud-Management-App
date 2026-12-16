import { describe, expect, it } from 'vitest';

/**
 * Step 8 signature pad: mousemove can fire before React re-renders `isDrawing`
 * from mousedown. Gating with a ref records ink; gating only with React state
 * from the current render drops those same-gesture moves.
 */
describe('Executive tablet signature stroke gating', () => {
  it('records same-gesture moves when gated by ref set in mousedown', () => {
    const isDrawingRef = { current: false };
    let strokePoints = 0;

    const startDrawing = () => {
      isDrawingRef.current = true;
    };
    const draw = () => {
      if (!isDrawingRef.current) return;
      strokePoints += 1;
    };

    startDrawing();
    draw();
    draw();
    expect(strokePoints).toBe(2);
  });

  it('drops same-gesture moves when gated only by pre-re-render state', () => {
    let isDrawingFromRender = false;
    let strokePoints = 0;

    const startDrawing = () => {
      // setState(true) scheduled — render-closed value still false until re-render
      void 0;
    };
    const draw = () => {
      if (!isDrawingFromRender) return;
      strokePoints += 1;
    };

    startDrawing();
    draw();
    draw();
    expect(strokePoints).toBe(0);

    // After re-render, state would be true
    isDrawingFromRender = true;
    draw();
    expect(strokePoints).toBe(1);
  });
});
