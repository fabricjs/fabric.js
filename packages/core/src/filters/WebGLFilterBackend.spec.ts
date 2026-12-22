import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { config } from '../config';
import { createCanvasElementFor } from '../util/misc/dom';
import { BaseFilter } from './BaseFilter';
import { Blur } from './Blur';
import { initFilterBackend } from './FilterBackend';
import { Grayscale } from './Grayscale';
import { Invert } from './Invert';
import { Resize } from './Resize';
import { WebGLFilterBackend } from './WebGLFilterBackend';
import { Canvas2dFilterBackend } from './Canvas2dFilterBackend';
import { isJSDOM } from '../../../../vitest.extend';
import type {
  TProgramCache,
  TWebGLPipelineState,
  TWebGLProgramCacheItem,
} from './typedefs';

describe('WebGL', () => {
  afterEach(() => {
    config.restoreDefaults();
  });

  it('types shader cache entries as possibly missing', () => {
    expectTypeOf<TProgramCache[string]>().toEqualTypeOf<
      TWebGLProgramCacheItem | undefined
    >();
  });

  it('initFilterBackend exists', () => {
    expect(initFilterBackend, 'initFilterBackend is a function').toBeTypeOf(
      'function',
    );
  });

  it('initFilterBackend node', (context) => {
    context.skip(!isJSDOM());

    expect(
      initFilterBackend(),
      'should init 2d backend on node',
    ).toBeInstanceOf(Canvas2dFilterBackend);
  });

  it('initFilterBackend browser', (context) => {
    context.skip(isJSDOM());

    expect(
      config.enableGLFiltering,
      'enableGLFiltering should be enabled by default',
    ).toBeTruthy();
    expect(
      initFilterBackend(),
      'should init webGL backend on browser',
    ).toBeInstanceOf(WebGLFilterBackend);
    config.configure({ textureSize: Infinity });
    expect(
      initFilterBackend(),
      'should fallback to 2d backend if textureSize is too big',
    ).toBeInstanceOf(Canvas2dFilterBackend);
    config.configure({ enableGLFiltering: false });
    expect(
      initFilterBackend(),
      'should init 2d backend if enableGLFiltering is false',
    ).toBeInstanceOf(Canvas2dFilterBackend);
  });

  it('reallocates targetTexture only when its allocated size mismatches the destination', () => {
    const filter = new BaseFilter();
    const runSequence = (
      steps: {
        destWidth?: number;
        destHeight?: number;
        updateSource?: 'width' | 'height';
      }[],
    ) => {
      const backend = new WebGLFilterBackend({ tileSize: 1 });
      try {
        const gl = {
          createTexture: () => ({}),
          bindTexture: vi.fn(),
          texParameteri: vi.fn(),
          texImage2D: vi.fn(),
          deleteTexture: vi.fn(),
          framebufferTexture2D: vi.fn(),
          bindFramebuffer: vi.fn(),
          finish: vi.fn(),
        } as unknown as WebGLRenderingContext;
        const state = {
          filterBackend: backend,
          sourceWidth: 200,
          sourceHeight: 200,
          destinationWidth: 200,
          destinationHeight: 200,
          context: gl,
          sourceTexture: backend.createTexture(gl, 200, 200),
          targetTexture: backend.createTexture(gl, 200, 200),
          passes: steps.length,
          pass: 0,
        } as TWebGLPipelineState;
        const createTexture = vi.spyOn(backend, 'createTexture');

        for (const step of steps) {
          if (step.destWidth !== undefined) {
            state.destinationWidth = step.destWidth;
          }
          if (step.destHeight !== undefined) {
            state.destinationHeight = step.destHeight;
          }
          filter._setupFrameBuffer(state);
          filter._swapTextures(state);
          if (step.updateSource === 'width') {
            state.sourceWidth = state.destinationWidth;
          } else if (step.updateSource === 'height') {
            state.sourceHeight = state.destinationHeight;
          }
        }

        return {
          allocated: createTexture.mock.calls.map(([, w, h]) => [w, h]),
          deletedCount: (gl.deleteTexture as ReturnType<typeof vi.fn>).mock
            .calls.length,
        };
      } finally {
        backend.dispose();
      }
    };

    // Resize(0.5, 0.5) (2 passes) + 3 filters:
    // pass 3 reallocates the stale 100x200 texture; pass 4 reuses 100x100.
    expect(
      runSequence([
        { destWidth: 100, updateSource: 'width' },
        { destHeight: 100, updateSource: 'height' },
        {},
        {},
        {},
      ]),
    ).toEqual({
      allocated: [
        [100, 200],
        [100, 100],
        [100, 100],
      ],
      deletedCount: 3,
    });

    // Single-axis Resize(0.5, 1) + 1 filter:
    // pass 2 must still reallocate the pre-resize 200x200 targetTexture.
    expect(
      runSequence([{ destWidth: 100, updateSource: 'width' }, {}, {}]),
    ).toEqual({
      allocated: [
        [100, 200],
        [100, 200],
      ],
      deletedCount: 2,
    });
  });

  it('applies filters after Resize on the WebGL backend without stale texture sizing', (context) => {
    context.skip(isJSDOM());

    const source = createCanvasElementFor({ width: 40, height: 40 });
    const ctx = source.getContext('2d')!;
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, 40, 20);
    ctx.fillStyle = '#0000ff';
    ctx.fillRect(0, 20, 40, 20);

    const backend = new WebGLFilterBackend({ tileSize: 64 });
    const apply = (input: HTMLCanvasElement, filters: BaseFilter<string>[]) => {
      const target = createCanvasElementFor(input);
      backend.applyFilters(filters, input, input.width, input.height, target);
      return target;
    };
    const expectSamePixels = (
      actualCanvas: HTMLCanvasElement,
      expectedCanvas: HTMLCanvasElement,
    ) => {
      expect([actualCanvas.width, actualCanvas.height]).toEqual([
        expectedCanvas.width,
        expectedCanvas.height,
      ]);
      const actual = actualCanvas
        .getContext('2d')!
        .getImageData(0, 0, actualCanvas.width, actualCanvas.height).data;
      const expected = expectedCanvas
        .getContext('2d')!
        .getImageData(0, 0, expectedCanvas.width, expectedCanvas.height).data;
      const maxDiff = actual.reduce(
        (max, value, i) => Math.max(max, Math.abs(value - expected[i])),
        0,
      );
      expect(maxDiff).toBeLessThanOrEqual(2);
    };

    try {
      const resized = apply(source, [new Resize({ scaleX: 0.5, scaleY: 0.5 })]);
      const resizedX = apply(source, [new Resize({ scaleX: 0.5, scaleY: 1 })]);

      // Resize(0.5, 0.5) followed by 2 filters (#5769)
      expectSamePixels(
        apply(source, [
          new Resize({ scaleX: 0.5, scaleY: 0.5 }),
          new Grayscale(),
          new Invert(),
        ]),
        apply(resized, [new Grayscale(), new Invert()]),
      );

      // Single-axis Resize(0.5, 1) followed by 1 filter
      expectSamePixels(
        apply(source, [new Resize({ scaleX: 0.5, scaleY: 1 }), new Invert()]),
        apply(resizedX, [new Invert()]),
      );

      // Resize followed by multi-pass Blur
      expectSamePixels(
        apply(source, [
          new Resize({ scaleX: 0.5, scaleY: 0.5 }),
          new Blur({ blur: 0.1 }),
        ]),
        apply(resized, [new Blur({ blur: 0.1 })]),
      );
    } finally {
      backend.dispose();
    }
  });
});
