const canvas = new fabric.Canvas(canvasEl, {
  // draw the controls over the overlay, so they are always visible
  controlsAboveOverlay: true,
  preserveObjectStacking: true,
});

const artboard = { left: 100, top: 50, width: 300, height: 200 };
const { left, top, width, height } = artboard;

// a path as big as the canvas, with a hole where the artboard is
const overlay = new fabric.Path(
  `M 0 0 H ${canvas.width} V ${canvas.height} H 0 Z
   M ${left} ${top} h ${width} v ${height} h ${-width} Z`,
  {
    fill: 'rgba(230, 230, 230, 0.8)',
    fillRule: 'evenodd',
    strokeWidth: 0,
  },
);
canvas.overlayImage = overlay;

const text = new fabric.FabricText('Drag me outside', {
  left: 290,
  top: 150,
  fontSize: 40,
});
canvas.add(text);
canvas.setActiveObject(text);

// export only the artboard, without the overlay
const exportArtboard = () => {
  const { viewportTransform, overlayImage } = canvas;
  try {
    canvas.overlayImage = undefined;
    canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
    return canvas.toDataURL(artboard);
  } finally {
    canvas.setViewportTransform(viewportTransform);
    canvas.overlayImage = overlayImage;
  }
};
