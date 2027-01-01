// P10-F12-T2 (Detail Plan S1): shadows within 150 m following the car, GTAO ambient occlusion, tone mapping, and antialiasing.
import { expect, test, type Page } from '@playwright/test';

type Box = [number, number, number, number];

interface WebGlCaps {
  renderer: string;
  softwareGl: boolean;
  hasClipControl: boolean;
  hasColorBufferFloat: boolean;
  hasHalfFloatTarget: boolean;
  maxSamples: number;
}

async function probeWebGlCaps(page: Page): Promise<WebGlCaps> {
  return page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) {
      return {
        renderer: '',
        softwareGl: false,
        hasClipControl: false,
        hasColorBufferFloat: false,
        hasHalfFloatTarget: false,
        maxSamples: 0,
      };
    }
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String((dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null) ?? gl.getParameter(gl.RENDERER) ?? '');
    const softwareGl = /swiftshader|llvmpipe|softpipe|basic render driver|software/i.test(renderer);
    const hasClipControl = Boolean(gl.getExtension('EXT_clip_control'));
    const hasColorBufferFloat = Boolean(gl.getExtension('EXT_color_buffer_float'));
    const hasHalfFloatTarget = hasColorBufferFloat || Boolean(gl.getExtension('EXT_color_buffer_half_float'));
    const maxSamples = Number(gl.getParameter(gl.MAX_SAMPLES) ?? 0);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { renderer, softwareGl, hasClipControl, hasColorBufferFloat, hasHalfFloatTarget, maxSamples };
  });
}

function expectedRenderInfo(caps: WebGlCaps, forceFullLight = false) {
  const fullLight = !caps.softwareGl || forceFullLight;
  const composer = fullLight && caps.hasHalfFloatTarget;
  const reversedDepth = composer && caps.hasClipControl;
  const msaaSamples = composer && caps.hasColorBufferFloat ? Math.min(caps.softwareGl ? 2 : 4, caps.maxSamples) : 0;
  return {
    softwareGl: caps.softwareGl,
    fullLight,
    composer,
    reversedDepth,
    logarithmicDepth: !reversedDepth,
    shadows: fullLight,
    gtao: reversedDepth,
    gtaoEnabled: reversedDepth,
    msaaSamples,
  };
}

async function meanLuma(page: Page, [x0, y0, x1, y1]: Box): Promise<number> {
  return page.evaluate(([a, b, c, d]) => {
    const src = document.querySelector('canvas')!;
    const out = document.createElement('canvas');
    out.width = src.width;
    out.height = src.height;
    const g = out.getContext('2d')!;
    g.drawImage(src, 0, 0);
    const rx = Math.round(a * out.width), ry = Math.round(b * out.height);
    const rw = Math.max(1, Math.round((c - a) * out.width)), rh = Math.max(1, Math.round((d - b) * out.height));
    const px = g.getImageData(rx, ry, rw, rh).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    return sum / (px.length / 4);
  }, [x0, y0, x1, y1] as Box);
}

async function openScene(page: Page, url: string, expected: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction((s) => window.__rd?.scene() === s, expected, { timeout: 90_000 });
  await page.evaluate(() => window.__rd.pause());
  await page.waitForTimeout(900);
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  return errors;
}

test('shadows: the car casts a shadow to the shaded side at noon, and the shadow follows the car past 150 m', async ({ page }) => {
  test.setTimeout(120_000);
  // At noon (azimuth 121 deg ESE, car facing north -z), the car's shadow falls onto the ground just to its left (-x).
  const errors = await openScene(page, '/?scene=physics&tiles=off&time=noon&light=full', 'physics');
  // Sample symmetric ground strips right beside the car (car spans x = 0.47..0.53 at y = 0.85..0.95).
  const leftShadow = await meanLuma(page, [0.445, 0.85, 0.465, 0.94]);
  const rightSunlit = await meanLuma(page, [0.535, 0.85, 0.555, 0.94]);
  expect(rightSunlit - leftShadow, `noon shadow contrast: left=${leftShadow.toFixed(1)}, right=${rightSunlit.toFixed(1)}`).toBeGreaterThan(12);

  // Teleport > 8 km south in city scene (well beyond the 150 m shadow frustum and past a floating-origin shift):
  // the shadow frustum must follow the car so a shadow is still cast beside it.
  errors.push(...(await openScene(page, '/?scene=city&tiles=off&time=noon&light=full', 'city')));
  await page.evaluate(() => {
    window.__rd.teleport('i5');
    window.__rd.pause();
  });
  await page.waitForTimeout(700);
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  const farLeft = await meanLuma(page, [0.445, 0.85, 0.465, 0.94]);
  const farRight = await meanLuma(page, [0.535, 0.85, 0.555, 0.94]);
  // On I-5 southbound the car faces south, so the ESE sun casts the shadow onto the right side (+x in screen space) of dark asphalt.
  expect(farLeft - farRight, `i5 shadow contrast after >8 km teleport: left=${farLeft.toFixed(1)}, right=${farRight.toFixed(1)}`).toBeGreaterThan(5);
  expect(errors).toEqual([]);
});

test('GTAO: toggling GTAO on vs off from the same camera darkens contact areas beside the car', async ({ page }) => {
  test.setTimeout(120_000);
  // Overcast fog turns off directional sun shadows (sun.castShadow = false) without moving rain particles,
  // so toggling GTAO on the paused scene compares identical geometry, lighting and camera.
  const errors = await openScene(page, '/?scene=city&tiles=off&time=noon&weather=fog&light=full', 'city');
  const caps = await probeWebGlCaps(page);
  const expected = expectedRenderInfo(caps, true);
  const infoOn = await page.evaluate(() => window.__rd.renderInfo?.() ?? null);
  expect(infoOn, 'renderInfo must match actual WebGL capabilities').toMatchObject(expected);

  if (expected.reversedDepth) {
    const leftBox: Box = [0.452, 0.86, 0.465, 0.93];
    const rightBox: Box = [0.535, 0.86, 0.548, 0.93];
    const openBox: Box = [0.35, 0.86, 0.39, 0.93];

    const onLeft = await meanLuma(page, leftBox);
    const onRight = await meanLuma(page, rightBox);
    const onOpen = await meanLuma(page, openBox);

    await page.evaluate(() => window.__rd.setGtao?.(false));
    await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    const infoOff = await page.evaluate(() => window.__rd.renderInfo?.() ?? null);
    expect(infoOff).toMatchObject({ gtao: true, gtaoEnabled: false });

    const offLeft = await meanLuma(page, leftBox);
    const offRight = await meanLuma(page, rightBox);
    const offOpen = await meanLuma(page, openBox);

    const deltaLeft = offLeft - onLeft;
    const deltaRight = offRight - onRight;
    const deltaOpen = offOpen - onOpen;
    expect(deltaLeft, `GTAO left same-camera darkening: on=${onLeft.toFixed(2)}, off=${offLeft.toFixed(2)}`).toBeGreaterThan(1.5);
    expect(deltaRight, `GTAO right same-camera darkening: on=${onRight.toFixed(2)}, off=${offRight.toFixed(2)}`).toBeGreaterThan(1.5);
    expect(deltaLeft, `contact darkening (${deltaLeft.toFixed(2)}) > open road delta (${deltaOpen.toFixed(2)})`).toBeGreaterThan(deltaOpen + 1.0);
    expect(deltaRight, `contact darkening (${deltaRight.toFixed(2)}) > open road delta (${deltaOpen.toFixed(2)})`).toBeGreaterThan(deltaOpen + 1.0);

    // Turning GTAO back on restores the original contact darkening from the same camera.
    await page.evaluate(() => window.__rd.setGtao?.(true));
    await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    const restoredLeft = await meanLuma(page, leftBox);
    expect(Math.abs(restoredLeft - onLeft), `restored=${restoredLeft.toFixed(2)} vs on=${onLeft.toFixed(2)}`).toBeLessThan(0.5);
  }
  expect(errors).toEqual([]);
});

test('EXT_clip_control fallback: falls back to logarithmic depth without GTAO and renders cleanly with 0 errors', async ({ page }) => {
  test.setTimeout(120_000);
  // Hide EXT_clip_control before WebGL context creation to exercise the non-reversed-depth fallback path.
  await page.addInitScript(() => {
    const patch = (proto: { getExtension?: (name: string) => unknown } | undefined) => {
      if (!proto?.getExtension) return;
      const orig = proto.getExtension;
      proto.getExtension = function (name: string) {
        if (name === 'EXT_clip_control') return null;
        return orig.call(this, name);
      };
    };
    patch(window.WebGL2RenderingContext?.prototype);
    patch(window.WebGLRenderingContext?.prototype);
  });

  const errors = await openScene(page, '/?scene=city&tiles=off&time=noon&light=full', 'city');
  const info = await page.evaluate(() => window.__rd.renderInfo?.() ?? null);
  expect(info).toMatchObject({ reversedDepth: false, logarithmicDepth: true, gtao: false, gtaoEnabled: false });

  // Scene still renders with noon sky and directional shadow on the fallback path.
  const sky = await meanLuma(page, [0.35, 0.04, 0.65, 0.14]);
  expect(sky, 'fallback noon sky brightness').toBeGreaterThan(150);

  // Toggling GTAO is a true no-op on the fallback path (no GTAOPass created).
  const box: Box = [0.452, 0.86, 0.465, 0.93];
  const before = await meanLuma(page, box);
  await page.evaluate(() => window.__rd.setGtao?.(false));
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  const after = await meanLuma(page, box);
  expect(Math.abs(after - before), `fallback GTAO toggle delta: before=${before.toFixed(2)}, after=${after.toFixed(2)}`).toBeLessThan(0.01);
  expect(errors).toEqual([]);
});

test('half-float target fallback: falls back to direct render without composer when half-float colour targets are unsupported', async ({ page }) => {
  test.setTimeout(120_000);
  // Hide both EXT_color_buffer_float and EXT_color_buffer_half_float before WebGL context creation so RGBA16F is not color-renderable.
  await page.addInitScript(() => {
    const patch = (proto: { getExtension?: (name: string) => unknown } | undefined) => {
      if (!proto?.getExtension) return;
      const orig = proto.getExtension;
      proto.getExtension = function (name: string) {
        if (name === 'EXT_color_buffer_float' || name === 'EXT_color_buffer_half_float') return null;
        return orig.call(this, name);
      };
    };
    patch(window.WebGL2RenderingContext?.prototype);
    patch(window.WebGLRenderingContext?.prototype);
  });

  const errors = await openScene(page, '/?scene=city&tiles=off&time=noon&light=full', 'city');
  const info = await page.evaluate(() => window.__rd.renderInfo?.() ?? null);
  expect(info).toMatchObject({
    composer: false,
    reversedDepth: false,
    logarithmicDepth: true,
    gtao: false,
    gtaoEnabled: false,
    msaaSamples: 0,
  });

  // Scene renders directly with visible noon sky and ground instead of a blank incomplete framebuffer.
  const sky = await meanLuma(page, [0.35, 0.04, 0.65, 0.14]);
  expect(sky, 'half-float fallback noon sky brightness').toBeGreaterThan(150);
  const road = await meanLuma(page, [0.35, 0.85, 0.45, 0.94]);
  expect(road, 'half-float fallback road brightness').toBeGreaterThan(20);
  expect(errors).toEqual([]);
});

test('tone mapping and antialiasing: noon/dusk/night stay well-exposed without clipping and diagonal road lines are smoothed', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  const skyBox: Box = [0.35, 0.04, 0.65, 0.14];
  const skies: number[] = [];
  for (const time of ['noon', '16:00', '22:00']) {
    errors.push(...(await openScene(page, `/?scene=city&tiles=off&time=${time}&light=full`, 'city')));
    skies.push(await meanLuma(page, skyBox));
    if (time === 'noon') {
      const caps = await probeWebGlCaps(page);
      const expected = expectedRenderInfo(caps, true);
      // Check antialiasing: scan across the diagonal white road edge lines in the lower half of the viewport
      // and confirm smooth intermediate luma transition pixels exist between dark asphalt and bright white line.
      const aa = await page.evaluate(() => {
        const src = document.querySelector('canvas')!;
        const out = document.createElement('canvas');
        out.width = src.width;
        out.height = src.height;
        const g = out.getContext('2d')!;
        g.drawImage(src, 0, 0);
        const w = out.width, h = out.height;
        const d = g.getImageData(0, Math.round(h * 0.55), w, Math.round(h * 0.35)).data;
        const rows = Math.round(h * 0.35);
        let smoothTransitions = 0;
        let clippedSky = 0;
        const sky = g.getImageData(Math.round(w * 0.35), Math.round(h * 0.04), Math.round(w * 0.3), Math.round(h * 0.1)).data;
        for (let i = 0; i < sky.length; i += 4) if (sky[i] === 255 && sky[i + 1] === 255 && sky[i + 2] === 255) clippedSky++;
        const lumaAt = (x: number, y: number) => {
          const i = (y * w + x) * 4;
          return 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        };
        for (let y = 0; y < rows; y += 2) {
          for (let x = 2; x < w - 2; x++) {
            const c = lumaAt(x, y);
            const l = lumaAt(x - 1, y);
            const r = lumaAt(x + 1, y);
            // Bright white line (> 175) next to dark road (< 120) with an intermediate anti-aliased pixel strictly between them
            if ((l < 120 && r > 165 && c > l + 12 && c < r - 12) || (r < 120 && l > 165 && c > r + 12 && c < l - 12)) {
              smoothTransitions++;
            }
          }
        }
        return { smoothTransitions, clippedSky };
      });
      expect(aa.clippedSky, 'noon sky should not hard-clip to pure white under NeutralToneMapping').toBe(0);
      if (expected.msaaSamples > 0) {
        expect(aa.smoothTransitions, 'diagonal road edge lines should have anti-aliased intermediate pixels').toBeGreaterThan(20);
      }
    }
  }
  expect(skies[0], `noon sky ${skies[0].toFixed(1)} > dusk ${skies[1].toFixed(1)}`).toBeGreaterThan(skies[1] + 10);
  expect(skies[1], `dusk sky ${skies[1].toFixed(1)} > night ${skies[2].toFixed(1)}`).toBeGreaterThan(skies[2] + 20);
  expect(skies[2], `night sky ${skies[2].toFixed(1)}`).toBeLessThan(50);
  expect(errors).toEqual([]);
});

async function assertDefaultPath(page: Page): Promise<void> {
  const errors = await openScene(page, '/?scene=physics&tiles=off&time=noon', 'physics');
  const caps = await probeWebGlCaps(page);
  const info = await page.evaluate(() => window.__rd.renderInfo?.() ?? null);
  expect(info).not.toBeNull();
  expect(info, `default path for renderer="${caps.renderer}"`).toMatchObject(expectedRenderInfo(caps, false));
  const sky = await meanLuma(page, [0.35, 0.04, 0.65, 0.14]);
  expect(sky, 'noon sky rendered cleanly on default path').toBeGreaterThan(150);
  expect(errors).toEqual([]);
}

test('default renderer path matches actual WebGL renderer and extensions', async ({ page }) => {
  test.setTimeout(120_000);
  await assertDefaultPath(page);
});

test('default renderer path handles unexpected software WebGL fallback without RD_SWIFTSHADER', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const patch = (proto: { getParameter?: (pname: number) => unknown } | undefined) => {
      if (!proto?.getParameter) return;
      const orig = proto.getParameter;
      proto.getParameter = function (pname: number) {
        if (pname === 0x9246 || pname === 0x1f01) return 'Google SwiftShader';
        return orig.call(this, pname);
      };
    };
    patch(window.WebGL2RenderingContext?.prototype);
    patch(window.WebGLRenderingContext?.prototype);
  });
  await assertDefaultPath(page);
});
