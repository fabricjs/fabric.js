/** Resizing clears the canvas, so only clear explicitly when its size is unchanged. */
export const prepareFilterCanvas = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) => {
  const { canvas } = ctx;
  if (canvas.width === width && canvas.height === height) {
    ctx.clearRect(0, 0, width, height);
  } else {
    canvas.width = width;
    canvas.height = height;
  }
};
