import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CanvasArtboardOverlays, type CanvasArtboardOverlaysProps } from '../canvasArea/CanvasArtboardOverlays';
import { toolStoreActions, useToolStore } from '../../stores';

const initial = useToolStore.getState();

/** The fills of everything drawn for a lasso around three points */
function fills(mode: 'lasso' | 'lasso-erase' | 'enclose-and-fill'): string[] {
  const props = {
    canvasProps: {
      dimensions: { width: 100, height: 100, dpi: 72 },
      layers: [],
      selection: null,
      lassoFillPreview: {
        points: [{ x: 1, y: 1 }, { x: 50, y: 1 }, { x: 50, y: 50 }],
        color: '#cc1122',
        opacity: 1,
        isTransparentInk: mode === 'lasso-erase',
        mode,
      },
    },
    artboardRef: { current: null },
    livePan: { x: 0, y: 0 },
    liveZoom: 1,
    liveRotation: 0,
    liveFlipX: false,
    liveFlipY: false,
  } as unknown as CanvasArtboardOverlaysProps;
  const html = renderToStaticMarkup(<CanvasArtboardOverlays {...props} />);
  return [...html.matchAll(/<path d="M 1 1[^>]*? fill="([^"]*)"/g)].map((m) => m[1]);
}

describe('Live Preview of Lasso Fill and Lasso Erase', () => {
  afterEach(() => useToolStore.setState(initial));

  it('leaves only the outline when it is off', () => {
    expect(fills('lasso')).toEqual(['#cc1122', 'none', 'none']);
    expect(fills('lasso-erase')).toEqual(['url(#lasso-fill-erase-pattern)', 'none', 'none']);
    toolStoreActions.setLassoLivePreview(false);
    expect(fills('lasso')).toEqual(['none', 'none']);
    expect(fills('lasso-erase')).toEqual(['none', 'none']);
    // Enclose and Fill shows an area to search, not the result
    expect(fills('enclose-and-fill')).toEqual(['#cc1122', 'none', 'none']);
  });
});
