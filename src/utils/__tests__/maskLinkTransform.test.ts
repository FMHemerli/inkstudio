import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nativeLiquifyBegin, nativeTransformBegin } from '../nativeEngineBridge';

const invokeMock = vi.fn().mockResolvedValue(null);

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));

describe('mask link transform & liquify IPC forwarding', () => {
  const prevWindow = (globalThis as Record<string, unknown>).window;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).window = { __TAURI_INTERNALS__: {} };
  });

  afterEach(() => {
    invokeMock.mockClear();
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  });

  it('forwards targetMask to native_transform_begin only when true', async () => {
    await nativeTransformBegin('affine', ['layer-1'], false, false);
    expect(invokeMock).toHaveBeenLastCalledWith('native_transform_begin', {
      mode: 'affine',
      layerIds: ['layer-1'],
      ignoreSelection: false,
    });

    await nativeTransformBegin('affine', ['layer-1'], false, true);
    expect(invokeMock).toHaveBeenLastCalledWith('native_transform_begin', {
      mode: 'affine',
      layerIds: ['layer-1'],
      ignoreSelection: false,
      targetMask: true,
    });
  });

  it('forwards targetMask to native_liquify_begin only when true', async () => {
    await nativeLiquifyBegin(false, ['layer-1'], false);
    expect(invokeMock).toHaveBeenLastCalledWith('native_liquify_begin', {
      multiLayer: false,
      layerIds: ['layer-1'],
    });

    await nativeLiquifyBegin(false, ['layer-1'], true);
    expect(invokeMock).toHaveBeenLastCalledWith('native_liquify_begin', {
      multiLayer: false,
      layerIds: ['layer-1'],
      targetMask: true,
    });
  });
});
