import Phaser from 'phaser';
import { nativeBlendMode, nativeMultiplyModes } from './native-blend';
import { PART_DEPTH_STEP } from './unit-depth';
import {
  configureNativeTriangleRendering,
  nativeQuadTriangleBatcher,
  packNativeQuadTriangles,
  NATIVE_ADDITIVE_TINT_MODE,
  NATIVE_COLOR_TINT_MODE,
  NATIVE_DEFAULT_RENDER_OPTIONS,
  type PackedNativeQuads,
} from './quad-renderer';
import { nativeSceneStats } from './native-scene-flatten';
import { NATIVE_SOURCE_PAGE_LIMIT, readNativeSourcePixels } from './native-source-pixels';
import { nativeTintPixels } from './native-tint-pixels';
import { runtimeBudget } from './runtime-budget';
import {
  nativeMeshTexture,
  isSharedPoses,
  nativeTriangles,
  type NativeMeshGraph,
  type NativeMeshPose,
  type NativeScenePose,
} from './native-mesh';
// NativeMeshPose is also the identity a drawn mesh remembers (NativeMesh.nativePose).

export { nativeMeshTexture };

export function preloadNativeMeshes(scene: Phaser.Scene, graph: NativeMeshGraph, prefix: string) {
  for (const [id, texture] of Object.entries(graph.textures))
    scene.load.image(nativeMeshTexture(prefix, id), '/' + texture.path);
}

/** A body may replace its fallback only after every texture its graph samples is uploaded. */
export function nativeMeshesReady(scene: Phaser.Scene, graph: NativeMeshGraph, prefix: string) {
  return Object.keys(graph.textures).every((id) =>
    scene.textures.exists(nativeMeshTexture(prefix, id)),
  );
}

/** All leaves of a sampled pose must be available before it replaces a fallback. */
export function nativePoseReady(
  scene: Phaser.Scene,
  prefix: string,
  poses: readonly NativeScenePose[],
): boolean {
  return (
    poses.length > 0 &&
    poses.every((pose) =>
      'group' in pose
        ? nativePoseReady(scene, prefix, pose.group)
        : scene.textures.exists(nativeMeshTexture(prefix, pose.texture)),
    )
  );
}

// Tiny additive pages amplify browser image-premultiplication rounding. Keep the correction
// at most 16K texels per page; larger pages retain their existing upload path.
const MAX_ADDITIVE_SOURCE_BYTES = 64 << 10;
const additiveSources = new WeakSet<Phaser.Textures.TextureSource>();

interface TextureGpuBaker {
  contextToken: WebGLTexture | null;
  program: WebGLProgram;
  posLoc: number;
  multLoc: WebGLUniformLocation | null;
  addLoc: WebGLUniformLocation | null;
  uvRectLoc: WebGLUniformLocation | null;
  vbo: WebGLBuffer;
  fbo: WebGLFramebuffer;
  srcTex: WebGLTexture;
  /** Straight-RGBA source sheet cache (up to 8 sheets): prevents texImage2D ping-ponging. */
  srcCache: Map<HTMLImageElement, { tex: WebGLTexture; src: string }>;
}
const TEXTURE_BAKER_SRC_CACHE_LIMIT = 8;
const textureBakers = new WeakMap<Phaser.Renderer.WebGL.WebGLRenderer, TextureGpuBaker | null>();

const TEXTURE_BAKE_VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;
// Matches nativeTintPixels(pixels, mult, add) bit-for-bit: straight RGB * mult + add, clamped
// before premultiplying with exact integer rounding into bottom-up RGBA bytes.
const TEXTURE_BAKE_FRAG = `
precision highp float;
uniform sampler2D uSrc;
uniform vec3 uMult;
uniform vec3 uAdd;
uniform vec4 uUvRect;
varying vec2 vUv;
void main() {
  vec4 s = texture2D(uSrc, uUvRect.xy + vUv * uUvRect.zw);
  vec3 c = clamp(s.rgb * uMult + uAdd, 0.0, 1.0);
  vec3 p = floor(c * s.a * 255.0 + 0.5) / 255.0;
  gl_FragColor = vec4(p, s.a);
}`;

function getTextureBaker(renderer: Phaser.Renderer.WebGL.WebGLRenderer): TextureGpuBaker | null {
  const gl = renderer.gl;
  if (
    !gl ||
    gl.isContextLost() ||
    typeof gl.createProgram !== 'function' ||
    typeof gl.createFramebuffer !== 'function'
  ) {
    return null;
  }
  const contextToken = renderer.blankTexture?.webGLTexture ?? null;
  const existing = textureBakers.get(renderer);
  if (existing === null) return null;
  if (
    existing !== undefined &&
    existing.contextToken === contextToken &&
    gl.isProgram(existing.program)
  )
    return existing;
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };
  const vs = compile(gl.VERTEX_SHADER, TEXTURE_BAKE_VERT);
  const fs = compile(gl.FRAGMENT_SHADER, TEXTURE_BAKE_FRAG);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    textureBakers.set(renderer, null);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    textureBakers.set(renderer, null);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    textureBakers.set(renderer, null);
    return null;
  }
  const posLoc = gl.getAttribLocation(program, 'aPos');
  const srcLoc = gl.getUniformLocation(program, 'uSrc');
  const multLoc = gl.getUniformLocation(program, 'uMult');
  const addLoc = gl.getUniformLocation(program, 'uAdd');
  const uvRectLoc = gl.getUniformLocation(program, 'uUvRect');
  const vbo = gl.createBuffer();
  const fbo = gl.createFramebuffer();
  const srcTex = gl.createTexture();
  if (posLoc < 0 || !vbo || !fbo || !srcTex) {
    gl.deleteProgram(program);
    if (vbo) gl.deleteBuffer(vbo);
    if (fbo) gl.deleteFramebuffer(fbo);
    if (srcTex) gl.deleteTexture(srcTex);
    textureBakers.set(renderer, null);
    return null;
  }
  const prevVao = renderer.glWrapper.state.vao;
  if (prevVao)
    renderer.glWrapper.updateVAO({
      vao: null as unknown as Phaser.Renderer.WebGL.Wrappers.WebGLVAOWrapper,
    });
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, srcTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.useProgram(program);
  if (srcLoc) gl.uniform1i(srcLoc, 0);
  const bound0 = renderer.glTextureUnits.units[0];
  gl.bindTexture(gl.TEXTURE_2D, bound0 ? bound0.webGLTexture : null);
  renderer.glWrapper.update(undefined, true);
  if (prevVao) renderer.glWrapper.updateVAO({ vao: prevVao }, true);
  const baker: TextureGpuBaker = {
    contextToken,
    program,
    posLoc,
    multLoc,
    addLoc,
    uvRectLoc,
    vbo,
    fbo,
    srcTex,
    srcCache: new Map(),
  };
  textureBakers.set(renderer, baker);
  return baker;
}

/**
 * Bakes straight source texels (optional crop + saturating color transform + premultiply with
 * exact integer rounding) directly on the main WebGL context, avoiding synchronous GPU-process
 * stalls from cross-context checkFramebufferStatus / readPixels.
 */
function bakeTintedOnGPU(
  renderer: Phaser.Renderer.WebGL.WebGLRenderer,
  target: Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper,
  source: HTMLImageElement | ImageBitmap,
  mul0: number,
  mul1: number,
  mul2: number,
  add0: number,
  add1: number,
  add2: number,
  u0: number,
  v0: number,
  uw: number,
  vh: number,
  cacheSource = true,
): boolean {
  const gl = renderer.gl;
  if (!target.webGLTexture || gl.isContextLost()) return false;
  const baker = getTextureBaker(renderer);
  if (!baker) return false;
  const prevVao = renderer.glWrapper.state.vao;
  if (prevVao)
    renderer.glWrapper.updateVAO({
      vao: null as unknown as Phaser.Renderer.WebGL.Wrappers.WebGLVAOWrapper,
    });

  gl.activeTexture(gl.TEXTURE0);
  if (cacheSource && source instanceof HTMLImageElement) {
    const imgSrc = source.currentSrc || source.src;
    let cached = baker.srcCache.get(source);
    if (cached && cached.src === imgSrc) {
      gl.bindTexture(gl.TEXTURE_2D, cached.tex);
    } else {
      let tex = cached?.tex;
      if (!tex) {
        if (baker.srcCache.size >= TEXTURE_BAKER_SRC_CACHE_LIMIT) {
          const oldestKey = baker.srcCache.keys().next().value!;
          const oldest = baker.srcCache.get(oldestKey)!;
          baker.srcCache.delete(oldestKey);
          tex = oldest.tex;
        } else {
          tex = gl.createTexture() ?? undefined;
        }
        if (!tex) {
          tex = baker.srcTex;
        } else {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        }
      }
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
      if (tex !== baker.srcTex) baker.srcCache.set(source, { tex, src: imgSrc });
    }
  } else {
    gl.bindTexture(gl.TEXTURE_2D, baker.srcTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, baker.fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.webGLTexture, 0);
  gl.viewport(0, 0, target.width, target.height);
  gl.disable(gl.SCISSOR_TEST);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.STENCIL_TEST);
  gl.disable(gl.CULL_FACE);
  gl.colorMask(true, true, true, true);

  gl.useProgram(baker.program);
  if (baker.multLoc) gl.uniform3f(baker.multLoc, mul0, mul1, mul2);
  if (baker.addLoc) gl.uniform3f(baker.addLoc, add0, add1, add2);
  if (baker.uvRectLoc) gl.uniform4f(baker.uvRectLoc, u0, v0, uw, vh);
  gl.bindBuffer(gl.ARRAY_BUFFER, baker.vbo);
  gl.enableVertexAttribArray(baker.posLoc);
  gl.vertexAttribPointer(baker.posLoc, 2, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disableVertexAttribArray(baker.posLoc);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);

  if (target.isMipmap()) {
    gl.bindTexture(gl.TEXTURE_2D, target.webGLTexture);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  const bound0 = renderer.glTextureUnits.units[0];
  gl.bindTexture(gl.TEXTURE_2D, bound0 ? bound0.webGLTexture : null);
  renderer.glWrapper.update(undefined, true);
  if (prevVao) renderer.glWrapper.updateVAO({ vao: prevVao }, true);
  return true;
}

function prepareAdditiveTexture(scene: Phaser.Scene, key: string) {
  if (!scene.textures.exists(key)) return;
  const source = scene.textures.get(key).source[0];
  const image = source.image;
  const previous = source.glTexture;
  if (
    additiveSources.has(source) ||
    !(image instanceof HTMLImageElement) ||
    image.width * image.height * 4 > MAX_ADDITIVE_SOURCE_BYTES ||
    !previous?.pma ||
    !source.flipY
  )
    return;
  const renderer = scene.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  const gl = renderer.gl;
  if (gl.isContextLost()) return;
  additiveSources.add(source);
  const pixels = readNativeSourcePixels(image);
  if (!pixels) return;
  const data = nativeTintPixels(pixels, [1, 1, 1], [0, 0, 0]);
  const texture = renderer.createTexture2D(
    previous.mipLevel,
    previous.minFilter,
    previous.magFilter,
    previous.wrapT,
    previous.wrapS,
    gl.RGBA,
    data,
    pixels.width,
    pixels.height,
    false,
    false,
    false,
  );
  // Keep the original image and TextureSource: tint reads, frames and the page owner use them.
  // The wrapper retains the premultiplied bytes for context restoration and normal deletion.
  source.glTexture = texture;
  renderer.deleteTexture(previous);
}

/**
 * Source multiply/add colors run on the GPU (NATIVE_COLOR_TINT_MODE: tint = multiply, tint2 =
 * add) whenever no texel can saturate (multiply + add <= 1 per channel). The source applies the
 * color per texel before bilinear filtering, so saturating colors (and colors outside 0..1) bake
 * the texels their leaf samples instead; see tintedTexture. LRU order of baked textures (bytes).
 */
const TINT_ORDER = new Map<string, number>();
/** Baked textures are texel copies: budget bytes, not texture count. */
let tintedBytesTotal = 0;
/** Baked colors quantize to byte steps (source colors are 8-bit) so keys stay bounded. */
const TINT_STEP = 255;
/**
 * Meshes a tinted texture is drawing right now. A mesh holds the `Frame` itself, not its key,
 * so removing a texture still on screen leaves that frame without a source and the triangle
 * batcher throws reading its `glTexture` — which ends the frame, and with it the game loop.
 */
const TINT_REFS = new Map<string, number>();
const isTinted = (key: string) => key.includes(':color:');
let tintTextures: Phaser.Textures.TextureManager | undefined;
export function retainTint(key: string) {
  if (isTinted(key)) TINT_REFS.set(key, (TINT_REFS.get(key) ?? 0) + 1);
}
export function releaseTint(key: string) {
  if (!isTinted(key)) return;
  const left = (TINT_REFS.get(key) ?? 0) - 1;
  if (left > 0) TINT_REFS.set(key, left);
  else {
    TINT_REFS.delete(key);
    evictTints();
  }
}
/** Drops least recently used unreferenced pages while over budget. */
function evictTints(keep?: string) {
  if (tintedBytesTotal <= runtimeBudget.tintedTextureBytes || !tintTextures) return;
  for (const [key, bytes] of TINT_ORDER) {
    if (tintedBytesTotal <= runtimeBudget.tintedTextureBytes) break;
    if (key === keep || TINT_REFS.has(key)) continue;
    if (tintTextures.exists(key)) tintTextures.remove(key);
    tintedBytesTotal -= bytes;
    TINT_ORDER.delete(key);
  }
}
const q = (v: number) => Math.round(v * TINT_STEP) / TINT_STEP;

/** Texel region (top-down image pixels) a leaf samples, with a bilinear guard margin. */
interface TintRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  pageWidth: number;
  pageHeight: number;
}
const regions = new WeakMap<readonly number[], TintRegion>();
function leafRegion(vertices: readonly number[], pageWidth: number, pageHeight: number) {
  let region = regions.get(vertices);
  if (region && region.pageWidth === pageWidth && region.pageHeight === pageHeight) return region;
  let u0 = Infinity,
    v0 = Infinity,
    u1 = -Infinity,
    v1 = -Infinity;
  for (let i = 0; i < vertices.length; i += 4) {
    u0 = Math.min(u0, vertices[i + 2]);
    u1 = Math.max(u1, vertices[i + 2]);
    v0 = Math.min(v0, vertices[i + 3]);
    v1 = Math.max(v1, vertices[i + 3]);
  }
  const x = Math.max(0, Math.floor(u0 * pageWidth) - 2),
    y = Math.max(0, Math.floor(v0 * pageHeight) - 2);
  region = {
    x,
    y,
    width: Math.max(1, Math.min(pageWidth, Math.ceil(u1 * pageWidth) + 2) - x),
    height: Math.max(1, Math.min(pageHeight, Math.ceil(v1 * pageHeight) + 2) - y),
    pageWidth,
    pageHeight,
  };
  regions.set(vertices, region);
  return region;
}

/**
 * Bakes the leaf's source color into a copy of only the texels it samples (plus a guard band),
 * keyed by page, region and byte-quantized color, so animated colors reuse a bounded set of small
 * textures instead of re-baking whole 8-64 MB pages. The caller remaps UVs into the region.
 */
/**
 * Small source pages are cached as straight RGBA bytes, least recently used first. Larger
 * pages retain only a sampled region. Raw WebGL reads avoid 2D canvas alpha conversion;
 * asynchronous bitmap crops remain available when that readback cannot be used.
 */
const SOURCE_PIXELS = new Map<string, { image: CanvasImageSource; data: ImageData }>();
const PAGE_LIMIT = NATIVE_SOURCE_PAGE_LIMIT;
let sourceBytes = 0;
function sourcePixels(key: string, image: HTMLImageElement): ImageData | undefined {
  const cached = SOURCE_PIXELS.get(key);
  if (cached && cached.image === image) {
    SOURCE_PIXELS.delete(key);
    SOURCE_PIXELS.set(key, cached);
    return cached.data;
  }
  if (cached) {
    SOURCE_PIXELS.delete(key);
    sourceBytes -= cached.data.data.length;
  }
  const bytes = image.width * image.height * 4;
  if (!bytes || bytes > PAGE_LIMIT) return undefined;
  let data = readNativeSourcePixels(image);
  if (!data) {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return undefined;
    ctx.drawImage(image, 0, 0);
    data = ctx.getImageData(0, 0, image.width, image.height);
  }
  SOURCE_PIXELS.set(key, { image, data });
  sourceBytes += bytes;
  for (const [oldest, entry] of SOURCE_PIXELS) {
    if (sourceBytes <= runtimeBudget.sourcePixelBytes) break;
    SOURCE_PIXELS.delete(oldest);
    sourceBytes -= entry.data.data.length;
  }
  return data;
}
/** Region crops of large pages by page and region: a bitmap once decoded, null while pending. */
const REGION_CROPS = new Map<string, ImageBitmap | null>();
const MAX_REGION_CROPS = 64;
function regionCrop(key: string, image: HTMLImageElement, region: TintRegion) {
  const cropKey = `${key}:${region.x},${region.y},${region.width},${region.height}`;
  const crop = REGION_CROPS.get(cropKey);
  if (crop) return crop;
  if (crop === null || typeof createImageBitmap !== 'function') return undefined;
  REGION_CROPS.set(cropKey, null);
  // From a Blob the browser decodes off the main thread; from the <img> itself Chrome decodes
  // synchronously. The file is already in the HTTP cache.
  fetch(image.currentSrc || image.src)
    .then((response) => response.blob())
    .then((blob) => createImageBitmap(blob, region.x, region.y, region.width, region.height))
    .then(
      (bitmap) => {
        REGION_CROPS.set(cropKey, bitmap);
        for (const [oldest, entry] of REGION_CROPS) {
          if (REGION_CROPS.size <= MAX_REGION_CROPS) break;
          REGION_CROPS.delete(oldest);
          entry?.close();
        }
      },
      () => REGION_CROPS.delete(cropKey),
    );
  return undefined;
}
function tintedTexture(
  scene: Phaser.Scene,
  original: string,
  pose: NativeMeshPose,
  /** False to only look the bake up: a miss returns undefined instead of baking now. */
  bake = true,
): { key: string; region: TintRegion } | undefined {
  const image = scene.textures.get(original).getSourceImage() as HTMLImageElement;
  const region = leafRegion(pose.vertices, image.width, image.height);
  const m = pose.multiply,
    a = pose.add;
  const mul0 = q(m[0]),
    mul1 = q(m[1]),
    mul2 = q(m[2]),
    add0 = q(a[0]),
    add1 = q(a[1]),
    add2 = q(a[2]);
  const key =
    original +
    ':color:' +
    region.x +
    ',' +
    region.y +
    ',' +
    region.width +
    ',' +
    region.height +
    ':' +
    mul0 +
    ',' +
    mul1 +
    ',' +
    mul2 +
    ',' +
    add0 +
    ',' +
    add1 +
    ',' +
    add2;
  const bytes = TINT_ORDER.get(key);
  if (bytes !== undefined && scene.textures.exists(key)) {
    // Only refresh LRU order when approaching budget to avoid Map mutation churn on every hit.
    if (tintedBytesTotal > runtimeBudget.tintedTextureBytes * 0.75) {
      TINT_ORDER.delete(key);
      TINT_ORDER.set(key, bytes);
    }
    return { key, region };
  }
  if (!bake) return undefined;
  const started = performance.now();
  const renderer = scene.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  const gl = renderer?.gl;
  const pageBytes = image.width * image.height * 4;
  // Fast GPU bake on the main WebGL context: avoids cross-context checkFramebufferStatus /
  // readPixels pipeline stalls and 2D canvas readback for both small pages and decoded crops.
  if (pageBytes > 0 && gl && !gl.isContextLost() && getTextureBaker(renderer)) {
    let bakeSource: HTMLImageElement | ImageBitmap | undefined;
    let u0 = 0,
      v0 = 0,
      uw = 1,
      vh = 1;
    if (pageBytes <= PAGE_LIMIT) {
      bakeSource = image;
      u0 = region.x / image.width;
      v0 = (image.height - region.y - region.height) / image.height;
      uw = region.width / image.width;
      vh = region.height / image.height;
    } else {
      bakeSource = regionCrop(original, image, region);
      if (!bakeSource) return undefined;
    }
    const texture = renderer.createTexture2D(
      0,
      gl.LINEAR,
      gl.LINEAR,
      gl.CLAMP_TO_EDGE,
      gl.CLAMP_TO_EDGE,
      gl.RGBA,
      undefined,
      region.width,
      region.height,
      false,
      false,
      false,
    );
    if (bakeTintedOnGPU(renderer, texture, bakeSource, mul0, mul1, mul2, add0, add1, add2, u0, v0, uw, vh)) {
      const srcRef = bakeSource;
      const origCreate = texture.createResource;
      texture.createResource = function (
        this: Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper,
      ) {
        origCreate.call(this);
        if (!renderer.gl.isContextLost() && srcRef.width > 0 && srcRef.height > 0)
          bakeTintedOnGPU(renderer, this, srcRef, mul0, mul1, mul2, add0, add1, add2, u0, v0, uw, vh);
      };
      tintTextures = scene.textures;
      nativeSceneStats.bakes++;
      if (!scene.textures.addGLTexture(key, texture)) {
        renderer.deleteTexture(texture);
        return undefined;
      }
      const size = region.width * region.height * 4;
      TINT_ORDER.set(key, size);
      tintedBytesTotal += size;
      evictTints(key);
      bakeSpent += performance.now() - started;
      return { key, region };
    }
    renderer.deleteTexture(texture);
  }
  const source = sourcePixels(original, image);
  // Keep large pages on the asynchronous crop path: uploading a whole page solely to read
  // one region is too expensive, even though the resulting CPU buffer would be small.
  let crop: ImageBitmap | undefined;
  if (!source) {
    crop = regionCrop(original, image, region);
    if (!crop) return undefined;
  }
  tintTextures = scene.textures;
  nativeSceneStats.bakes++;
  let pixels: ImageData;
  if (source) {
    pixels = new ImageData(region.width, region.height);
    const rowBytes = region.width * 4;
    for (let row = 0; row < region.height; row++) {
      const from = ((region.y + row) * source.width + region.x) * 4;
      pixels.data.set(source.data.subarray(from, from + rowBytes), row * rowBytes);
    }
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = region.width;
    canvas.height = region.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw Error('Native color transform needs a 2D canvas');
    ctx.drawImage(crop!, 0, 0);
    pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  }
  const data = nativeTintPixels(pixels, [mul0, mul1, mul2], [add0, add1, add2]);
  // Bytes already have premultiplied alpha and bottom-up rows. Preserve them on every upload,
  // including context restoration, instead of applying Phaser's default conversions again.
  const texture = renderer.createTexture2D(
    0,
    gl.LINEAR,
    gl.LINEAR,
    gl.CLAMP_TO_EDGE,
    gl.CLAMP_TO_EDGE,
    gl.RGBA,
    data,
    region.width,
    region.height,
    false,
    false,
    false,
  );
  if (!scene.textures.addGLTexture(key, texture)) {
    renderer.deleteTexture(texture);
    return undefined;
  }
  const size = region.width * region.height * 4;
  TINT_ORDER.set(key, size);
  tintedBytesTotal += size;
  // Evict only what nothing is drawing; a texture in use waits for its meshes to let it go.
  evictTints(key);
  bakeSpent += performance.now() - started;
  return { key, region };
}

/**
 * Texel bakes a frame may spend under a bake budget (canvas draw, readback and texture upload
 * each stall the frame): past it, a saturating leaf clamps on the GPU until a later frame bakes
 * it. The budget resets with the game loop's frame counter.
 */
const BAKE_BUDGET_MS = 1.5;
let bakeFrame = -1;
let bakeSpent = 0;
function bakeAllowed(scene: Phaser.Scene) {
  const frame = (scene.game as { loop?: { frame?: number } }).loop?.frame;
  if (frame === undefined) return true;
  if (frame !== bakeFrame) {
    bakeFrame = frame;
    bakeSpent = 0;
  }
  return bakeSpent < BAKE_BUDGET_MS;
}

/** Merged-run triangle lists by the runs' vertex counts (strips, one texture source). */
const mergedTriangleCache = new Map<string, number[]>();
function mergedTriangles(poses: readonly NativeScenePose[], start: number, end: number) {
  let key = '';
  for (let i = start; i < end; i++) key += (poses[i] as NativeMeshPose).vertices.length / 4 + ',';
  let cached = mergedTriangleCache.get(key);
  if (!cached) {
    if (mergedTriangleCache.size >= 4096) mergedTriangleCache.clear();
    cached = [];
    let base = 0;
    for (let i = start; i < end; i++) {
      const count = (poses[i] as NativeMeshPose).vertices.length / 4;
      for (let t = 0; t < count - 2; t++)
        cached.push(base + (t % 2 ? t + 1 : t), base + (t % 2 ? t : t + 1), base + t + 2, 0);
      base += count;
    }
    mergedTriangleCache.set(key, cached);
  }
  return cached;
}

interface CompiledRun {
  key: string;
  order: number;
  length: number;
  first: NativeMeshPose;
  last: NativeMeshPose;
  texture: string;
  isTinted: boolean;
  tint: number;
  tint2: number;
  mode: number;
  blend: number;
  alpha: number;
  vertices: number[];
  indices: number[];
  packed?: PackedNativeQuads;
}
interface CompiledPlan {
  scene: Phaser.Scene;
  prefix: string;
  detached: boolean;
  merge: boolean;
  gpuSaturate: boolean;
  additiveTint: boolean;
  hasTinted: boolean;
  runs: CompiledRun[];
}
/** Pre-compiled run plans for memoized shared pose lists (never populated for transient 1-frame lists). */
const compiledPlans = new WeakMap<readonly NativeScenePose[], CompiledPlan>();

// Per-leaf draw state of the poses being rendered, resolved before runs are formed.
let sLeaf: boolean[] = [];
let sTexture: string[] = [];
let sTint: number[] = [];
let sTint2: number[] = [];
let sMode: number[] = [];
let sBlend: number[] = [];
let sAlpha: number[] = [];
let sRegion: (TintRegion | undefined)[] = [];
let sPending: boolean[] = [];

const white = (m: readonly number[]) => m[0] === 1 && m[1] === 1 && m[2] === 1;
const unit = (v: number) => v >= 0 && v <= 1;
const byte = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255);
const rgb = (c: readonly number[]) => (byte(c[0]) << 16) | (byte(c[1]) << 8) | byte(c[2]);

type NativeMesh = Phaser.GameObjects.Mesh2D & {
  _alpha: number;
  tint: number;
  tint2: number;
  tintMode: number;
  blendMode: unknown;
  /** Render pass that last used this mesh; stale meshes are released. */
  nativeStamp: number;
  /** The pose object last drawn: the same shared sample again needs only position and depth. */
  nativePose?: NativeMeshPose;
  /** Base color and blend of that pose, restored each frame before status tints combine with it. */
  nativeTint: number;
  nativeTint2: number;
  nativeTintMode: number;
  nativeBlend: number;
  /** The real additive blend slot, for a status tint mode that must replace the additive tint. */
  nativeAdditiveBlend?: number;
  /** Last pose and length of the merged run this mesh draws (a lone leaf: itself, 1). */
  nativeRunLast?: NativeMeshPose;
  nativeRunLength: number;
  /** Drawn with a GPU clamp while its texel bake waited for budget: re-render when it lands. */
  nativePending?: boolean;
  /** True when `vertices` is shared via CompiledPlan and must not be mutated in place. */
  nativeSharedVertices?: boolean;
  /** Pre-packed Float32Array quad stream matching `vertices`/`indices` for fast WebGL submission. */
  nativePacked?: PackedNativeQuads;
  /** Leaf/run key this mesh currently represents, for O(1) slot-aligned reuse without Map.get. */
  nativeKey?: string;
};

type MeshRenderStepFn = (
  renderer: unknown,
  src: NativeMesh,
  drawingContext: unknown,
  parentMatrix: unknown,
  renderStep: number,
  displayList: unknown,
  displayListIndex: number,
) => void;

let origMeshRenderStep: MeshRenderStepFn | undefined;

function fastNativeMeshStep(
  renderer: unknown,
  src: NativeMesh,
  drawingContext: unknown,
  parentMatrix: unknown,
  renderStep: number,
  displayList: unknown,
  displayListIndex: number,
) {
  const custom = src.customRenderNodes as {
    BatchHandlerTriangles?: {
      batchTriangles(
        ctx: unknown,
        obj: unknown,
        parent: unknown,
        transformer: unknown,
        vertices: unknown,
        indices: unknown,
        options: unknown,
      ): void;
    };
    Transformer?: unknown;
  };
  const batcher = custom.BatchHandlerTriangles;
  if (
    !batcher ||
    !src.renderAsTriangles ||
    (src as unknown as { lighting?: boolean }).lighting ||
    (src as unknown as { smoothPixelArt?: boolean | null }).smoothPixelArt
  ) {
    origMeshRenderStep!(
      renderer,
      src,
      drawingContext,
      parentMatrix,
      renderStep,
      displayList,
      displayListIndex,
    );
    return;
  }
  const transformer =
    custom.Transformer ||
    (src.defaultRenderNodes as { Transformer?: unknown }).Transformer;
  batcher.batchTriangles(
    drawingContext,
    src,
    parentMatrix,
    transformer,
    src.vertices,
    src.indices,
    NATIVE_DEFAULT_RENDER_OPTIONS,
  );
}

/**
 * Installs a fast Mesh2D render step on this mesh's step list for unlit native meshes routed
 * to the shared quad-triangle batcher: bypasses `submitterNode.setRenderOptions` and
 * `camera.addToRenderList` (native meshes are non-interactive), delegating transparently to
 * Phaser's default `Mesh2DWebGLRenderer` whenever lighting, smoothPixelArt, or another batcher
 * is active.
 */
function ensureFastNativeMeshStep(mesh: NativeMesh) {
  const steps = (mesh as unknown as { _renderSteps?: MeshRenderStepFn[] })._renderSteps;
  if (!steps || typeof steps[0] !== 'function' || steps[0] === fastNativeMeshStep) return;
  origMeshRenderStep ??= steps[0];
  steps[0] = fastNativeMeshStep;
}
/**
 * Parked meshes are interchangeable across views: one pool per scene bounds the hidden objects
 * left on the display list, while a detached (group content) view keeps a few of its own.
 */
const sceneSpares = new WeakMap<Phaser.Scene, NativeMesh[]>();
const SCENE_SPARE_LIMIT = 1024;

/** Retained polygon meshes follow the caller's battle/replay clock, with no tweens. */
/** Parked meshes kept per view; animation swaps a handful of leaf keys per frame at most. */
const SPARE_LIMIT = 6;

export class NativeMeshView {
  readonly meshes = new Map<string, Phaser.GameObjects.Mesh2D>();
  /**
   * The mesh drawn for each pose index of the last render: the run head's mesh at its index,
   * undefined for merged followers and groups. Lets the scene view find a leaf's object
   * without a string-keyed lookup per leaf per frame.
   */
  readonly runMeshes: (Phaser.GameObjects.Mesh2D | undefined)[] = [];
  private spare: NativeMesh[] = [];
  /** Single-mesh shortcut: avoids Map.get hashing on 1-leaf particles and 1-run merged views. */
  private singleKey?: string;
  private singleMesh?: NativeMesh;
  private textureKeys = new Map<number, string>();
  private stamp = 0;
  private renderer: Phaser.Renderer.WebGL.WebGLRenderer;
  private additiveBlend: number;
  private lastPoses?: readonly NativeScenePose[];
  private lastMerge = false;
  private lastGpuSaturate = false;
  readonly lastRunMeshes: NativeMesh[] = [];
  private lastRunOrders: number[] = [];
  private lastRunAlphas: number[] = [];
  /**
   * Scene-attached additive leaves draw through the additive tint mode in the normal blend state
   * (exact on the opaque backbuffer). Detached leaves compose into transparent buffers, whose
   * alpha the real additive mode must keep, so they keep it.
   */
  private additiveTint: boolean;
  private readonly triangleBatcher: Phaser.Renderer.WebGL.RenderNodes.BatchHandlerTri | undefined;
  /**
   * Apply saturating leaf colors as a GPU tint (clamped after filtering) instead of baking the
   * sampled texels: a per-color-step canvas bake and texture upload otherwise stalls the frame
   * whenever many units flash at once. Off by default, where source fidelity wins.
   */
  gpuSaturate = false;
  /**
   * Draw consecutive leaves that share a texture, color, blend and alpha as one mesh: their
   * strips concatenate in order, so the pixels are the same, and a unit of a dozen parts costs
   * the display list (sort, cull, render step) one or two objects instead of a dozen.
   */
  mergeLeaves = false;
  /** Defer texel bakes past the frame's bake budget (see BAKE_BUDGET_MS). */
  bakeBudget = false;
  constructor(
    private scene: Phaser.Scene,
    private prefix: string,
    /** Detached meshes are drawn by an owner (a group buffer), never by the scene display list. */
    private detached = false,
  ) {
    this.renderer = scene.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    this.additiveTint = configureNativeTriangleRendering(this.renderer) && !detached;
    this.additiveBlend = nativeBlendMode(this.renderer, 8);
    this.triangleBatcher = nativeQuadTriangleBatcher(this.renderer);
  }
  private baseTexture(id: number) {
    let key = this.textureKeys.get(id);
    if (key === undefined) {
      key = nativeMeshTexture(this.prefix, id);
      this.textureKeys.set(id, key);
    }
    return key;
  }
  matchesFastPath(poses: readonly NativeScenePose[]) {
    return (
      poses === this.lastPoses &&
      this.mergeLeaves === this.lastMerge &&
      this.gpuSaturate === this.lastGpuSaturate
    );
  }
  render(
    poses: readonly NativeScenePose[],
    x: number,
    y: number,
    depth: number,
    alpha = 1,
    /**
     * False when the caller assigns final depths itself (NativeSceneView orders
     * leaves among blend groups, a different order than the leaf list here):
     * skips a depth write that would be overwritten one line later.
     */
    assignDepth = true,
  ) {
    // Fast path for immutable shared pose lists unchanged since the previous render:
    // skip Pass 1 state resolution, run merging, map lookups and stale-mesh scans.
    const merge = this.mergeLeaves;
    if (
      poses === this.lastPoses &&
      merge === this.lastMerge &&
      this.gpuSaturate === this.lastGpuSaturate
    ) {
      const runs = this.lastRunMeshes;
      const orders = this.lastRunOrders;
      const alphas = this.lastRunAlphas;
      for (let i = 0; i < runs.length; i++) {
        const mesh = runs[i];
        if (mesh.tint !== mesh.nativeTint) mesh.tint = mesh.nativeTint;
        if (mesh.tint2 !== mesh.nativeTint2) mesh.tint2 = mesh.nativeTint2;
        if (mesh.tintMode !== mesh.nativeTintMode) mesh.tintMode = mesh.nativeTintMode;
        if (mesh.blendMode !== mesh.nativeBlend) mesh.setBlendMode(mesh.nativeBlend);
        mesh.x = x;
        mesh.y = y;
        if (assignDepth) {
          const wantDepth = depth + orders[i] * PART_DEPTH_STEP;
          if (mesh.depth !== wantDepth) mesh.setDepth(wantDepth);
        }
        const wantAlpha = alpha * alphas[i];
        if (mesh._alpha !== wantAlpha) {
          if (wantAlpha > 0 && wantAlpha <= 1 && mesh._alpha > 0) mesh._alpha = wantAlpha;
          else mesh.setAlpha(wantAlpha);
        }
        if (!mesh.visible) mesh.setVisible(true);
      }
      return;
    }
    // Group poses are skipped: NativeSceneView passes its full list and composites groups itself.
    const stamp = ++this.stamp;
    const n = poses.length;
    // Shared/looping pose lists hit a pre-compiled run plan: skips Pass 1 state resolution,
    // run merging, mergedTriangles key building, and affine vertex transforms across all
    // instances and subsequent animation cycles. Transient 1-frame pose lists bypass WeakMap
    // lookups/insertions completely to avoid ephemeron GC pressure.
    const shared = isSharedPoses(poses);
    const cachedPlan = shared ? compiledPlans.get(poses) : undefined;
    if (
      cachedPlan &&
      cachedPlan.scene === this.scene &&
      cachedPlan.prefix === this.prefix &&
      cachedPlan.detached === this.detached &&
      cachedPlan.merge === merge &&
      cachedPlan.gpuSaturate === this.gpuSaturate &&
      cachedPlan.additiveTint === this.additiveTint
    ) {
      let valid = true;
      const runs = cachedPlan.runs;
      if (cachedPlan.hasTinted) {
        const textures = this.scene.textures;
        for (let i = 0; i < runs.length; i++)
          if (runs[i].isTinted && !textures.exists(runs[i].texture)) {
            valid = false;
            break;
          }
      }
      if (valid) {
        const runMeshes = this.runMeshes;
        if (!assignDepth) {
          runMeshes.length = n;
          for (let i = 0; i < n; i++) runMeshes[i] = undefined;
        }
        const lastRunMeshes = this.lastRunMeshes;
        const lastRunOrders = this.lastRunOrders;
        const lastRunAlphas = this.lastRunAlphas;
        const prevLen = lastRunMeshes.length;
        const runCount = runs.length;
        for (let r = 0; r < runCount; r++) {
          const run = runs[r];
          const wantAlpha = alpha * run.alpha;
          const wantDepth = depth + run.order * PART_DEPTH_STEP;
          let mesh: NativeMesh | undefined;
          if (this.singleKey === run.key) {
            mesh = this.singleMesh;
          } else if (r < prevLen && lastRunMeshes[r].nativeKey === run.key) {
            mesh = lastRunMeshes[r];
          } else {
            mesh = this.meshes.get(run.key) as NativeMesh | undefined;
          }
          if (!mesh) {
            const recycled = this.takeSpare();
            if (recycled) {
              mesh = recycled;
              mesh.vertices = run.vertices;
              mesh.indices = run.indices;
              mesh.nativePacked = run.packed;
              mesh.nativeSharedVertices = true;
              mesh.setTexture(run.texture);
              retainTint(run.texture);
              this.meshes.set(run.key, mesh);
            } else {
              mesh = new Phaser.GameObjects.Mesh2D(
                this.scene,
                x,
                y,
                run.texture,
                run.vertices,
                run.indices,
                true,
              ) as NativeMesh;
              mesh.nativePacked = run.packed;
              mesh.nativeSharedVertices = true;
              mesh.setOrigin(0, 0).setRenderAsTriangles(true);
              if (this.triangleBatcher) {
                Object.assign(mesh.customRenderNodes, {
                  BatchHandlerTriangles: this.triangleBatcher,
                });
                ensureFastNativeMeshStep(mesh);
              }
              if (!this.detached) this.scene.add.existing(mesh);
              this.meshes.set(run.key, mesh);
              retainTint(run.texture);
            }
          } else {
            if (mesh.vertices !== run.vertices) {
              mesh.vertices = run.vertices;
              mesh.nativeSharedVertices = true;
            }
            if (mesh.indices !== run.indices) mesh.indices = run.indices;
            if (mesh.nativePacked !== run.packed) mesh.nativePacked = run.packed;
            if (mesh.texture.key !== run.texture) {
              releaseTint(mesh.texture.key);
              retainTint(run.texture);
              mesh.setTexture(run.texture);
            }
          }
          if (!assignDepth) runMeshes[run.order] = mesh;
          mesh.nativeKey = run.key;
          mesh.nativeStamp = stamp;
          mesh.nativePose = run.first;
          mesh.nativeRunLast = run.last;
          mesh.nativeRunLength = run.length;
          mesh.nativePending = false;
          mesh.nativeTint = run.tint;
          mesh.nativeTint2 = run.tint2;
          mesh.nativeTintMode = run.mode;
          mesh.nativeBlend = run.blend;
          if (mesh.tint !== run.tint) mesh.tint = run.tint;
          if (mesh.tint2 !== run.tint2) mesh.tint2 = run.tint2;
          if (mesh.tintMode !== run.mode) mesh.tintMode = run.mode;
          if (mesh.blendMode !== run.blend) mesh.setBlendMode(run.blend);
          if (run.mode === NATIVE_ADDITIVE_TINT_MODE)
            mesh.nativeAdditiveBlend = this.additiveBlend;
          mesh.x = x;
          mesh.y = y;
          if (assignDepth && mesh.depth !== wantDepth) mesh.setDepth(wantDepth);
          if (mesh._alpha !== wantAlpha) {
            if (wantAlpha > 0 && wantAlpha <= 1 && mesh._alpha > 0) mesh._alpha = wantAlpha;
            else mesh.setAlpha(wantAlpha);
          }
          if (!mesh.visible) mesh.setVisible(true);
          lastRunMeshes[r] = mesh;
          lastRunOrders[r] = run.order;
          lastRunAlphas[r] = run.alpha;
        }
        lastRunMeshes.length = runCount;
        lastRunOrders.length = runCount;
        lastRunAlphas.length = runCount;
        if (runCount !== this.meshes.size)
          for (const [key, mesh] of this.meshes)
            if ((mesh as NativeMesh).nativeStamp !== stamp) {
              releaseTint(mesh.texture.key);
              this.meshes.delete(key);
              this.park(mesh as NativeMesh);
            }
        if (runCount === 1) {
          this.singleKey = runs[0].key;
          this.singleMesh = lastRunMeshes[0];
        } else {
          this.singleKey = undefined;
          this.singleMesh = undefined;
        }
        this.lastPoses = poses;
        this.lastMerge = merge;
        this.lastGpuSaturate = this.gpuSaturate;
        return;
      }
    }
    const recordPlan = shared;
    if (sLeaf.length < n) {
      sLeaf = new Array(n);
      sTexture = new Array(n);
      sTint = new Array(n);
      sTint2 = new Array(n);
      sMode = new Array(n);
      sBlend = new Array(n);
      sAlpha = new Array(n);
      sRegion = new Array(n);
      sPending = new Array(n);
    }
    // Pass 1: each leaf's draw state (texture, tint, mode, blend, alpha).
    let hadPending = false;
    for (let order = 0; order < n; order++) {
      const pose = poses[order];
      if ('group' in pose) {
        sLeaf[order] = false;
        continue;
      }
      sLeaf[order] = true;
      const m = pose.multiply,
        a = pose.add;
      const identityMul = white(m);
      const hasAdd = a[0] !== 0 || a[1] !== 0 || a[2] !== 0;
      let texture = this.baseTexture(pose.texture);
      if (pose.blend === 8) prepareAdditiveTexture(this.scene, texture);
      let tint = 0xffffff,
        tint2 = 0,
        mode = 0;
      const additive = pose.blend === 8 && this.additiveTint;
      if (additive) mode = NATIVE_ADDITIVE_TINT_MODE;
      let region: TintRegion | undefined;
      let pending = false;
      if (!identityMul || hasAdd) {
        const unitRange =
          unit(m[0]) && unit(m[1]) && unit(m[2]) && unit(a[0]) && unit(a[1]) && unit(a[2]);
        if (
          // A folded group color applies after filtering, exactly as its group buffer's would.
          pose.folded ||
          (this.gpuSaturate && unitRange) ||
          (unit(m[0]) &&
            unit(m[1]) &&
            unit(m[2]) &&
            a[0] >= 0 &&
            a[1] >= 0 &&
            a[2] >= 0 &&
            // No texel can saturate, so transforming after bilinear filtering equals before.
            m[0] + a[0] <= 1 &&
            m[1] + a[1] <= 1 &&
            m[2] + a[2] <= 1)
        ) {
          tint = rgb(m);
          if (hasAdd) {
            tint2 = rgb(a);
            if (!additive) mode = NATIVE_COLOR_TINT_MODE;
          }
        } else {
          // Saturating colors clamp per texel before filtering: bake just those texels. Under a
          // bake budget, a color the GPU can carry clamps there until a later frame bakes it.
          const baked = tintedTexture(
            this.scene,
            texture,
            pose,
            !this.bakeBudget || !unitRange || bakeAllowed(this.scene),
          );
          if (baked) {
            texture = baked.key;
            region = baked.region;
          } else {
            pending = true;
            hadPending = true;
            tint = rgb(m);
            tint2 = rgb(a);
            if (!additive) mode = NATIVE_COLOR_TINT_MODE;
          }
        }
      }
      sTexture[order] = texture;
      sTint[order] = tint;
      sTint2[order] = tint2;
      sMode[order] = mode;
      sBlend[order] =
        pose.blend === 0 || additive
          ? Phaser.BlendModes.NORMAL
          : pose.blend === 8
            ? this.additiveBlend
            : pose.blend === 3
              ? nativeMultiplyModes(this.renderer)[0]
              : nativeBlendMode(this.renderer, pose.blend);
      sAlpha[order] = m[3];
      sRegion[order] = region;
      sPending[order] = pending;
    }
    // Pass 2: runs of consecutive leaves with one draw state, each drawn by one mesh under the
    // first leaf's key (every run is one leaf long unless leaves merge).
    const runMeshes = this.runMeshes;
    if (!assignDepth) runMeshes.length = n;
    const lastRunMeshes = this.lastRunMeshes;
    const lastRunOrders = this.lastRunOrders;
    const lastRunAlphas = this.lastRunAlphas;
    lastRunMeshes.length = 0;
    lastRunOrders.length = 0;
    lastRunAlphas.length = 0;
    const planRuns: CompiledRun[] | undefined = recordPlan && !hadPending ? [] : undefined;
    let planHasTinted = false;
    let drawn = 0;
    let firstDrawnKey: string | undefined;
    let order = 0;
    while (order < n) {
      if (!sLeaf[order]) {
        if (!assignDepth) runMeshes[order] = undefined;
        order++;
        continue;
      }
      const first = poses[order] as NativeMeshPose;
      let end = order + 1;
      if (merge)
        while (
          end < n &&
          sLeaf[end] &&
          sTexture[end] === sTexture[order] &&
          sTint[end] === sTint[order] &&
          sTint2[end] === sTint2[order] &&
          sMode[end] === sMode[order] &&
          sBlend[end] === sBlend[order] &&
          sAlpha[end] === sAlpha[order]
        )
          end++;
      const length = end - order;
      const last = poses[end - 1] as NativeMeshPose;
      const texture = sTexture[order],
        tint = sTint[order],
        tint2 = sTint2[order],
        mode = sMode[order],
        wantBlend = sBlend[order],
        pending = sPending[order];
      const wantAlpha = alpha * sAlpha[order];
      const wantDepth = depth + order * PART_DEPTH_STEP;
      drawn++;
      if (drawn === 1) firstDrawnKey = first.key;
      if (!assignDepth) for (let i = order + 1; i < end; i++) runMeshes[i] = undefined;
      let mesh =
        this.singleKey === first.key
          ? this.singleMesh
          : (this.meshes.get(first.key) as NativeMesh | undefined);
      if (!assignDepth) runMeshes[order] = mesh;
      if (
        mesh &&
        mesh.nativePose === first &&
        mesh.nativeRunLast === last &&
        mesh.nativeRunLength === length &&
        !(mesh.nativePending && !pending) &&
        // A flag flip (GPU clamp vs bake) changes the draw state of an unchanged pose.
        mesh.nativeTint === tint &&
        mesh.nativeTint2 === tint2 &&
        mesh.nativeTintMode === mode &&
        mesh.nativeBlend === wantBlend &&
        mesh.texture.key === texture
      ) {
        // The same shared sample as last render: vertices, texture, blend and color are
        // unchanged, so only the origin, depth and alpha can differ (and the base tint is
        // restored under whatever a status tint combined into it).
        mesh.nativeStamp = stamp;
        if (mesh.tint !== mesh.nativeTint) mesh.tint = mesh.nativeTint;
        if (mesh.tint2 !== mesh.nativeTint2) mesh.tint2 = mesh.nativeTint2;
        if (mesh.tintMode !== mesh.nativeTintMode) mesh.tintMode = mesh.nativeTintMode;
        if (mesh.blendMode !== mesh.nativeBlend) mesh.setBlendMode(mesh.nativeBlend);
        mesh.x = x;
        mesh.y = y;
        if (assignDepth && mesh.depth !== wantDepth) mesh.setDepth(wantDepth);
        if (mesh._alpha !== wantAlpha) {
          if (wantAlpha > 0 && wantAlpha <= 1 && mesh._alpha > 0) mesh._alpha = wantAlpha;
          else mesh.setAlpha(wantAlpha);
        }
        if (!mesh.visible) mesh.setVisible(true);
        if (planRuns) {
          mesh.nativeSharedVertices = true;
          const packed =
            mesh.nativePacked ??
            (this.triangleBatcher
              ? packNativeQuadTriangles(
                  mesh.vertices as number[],
                  mesh.indices as number[],
                  mesh.flipV,
                )
              : undefined);
          mesh.nativePacked = packed;
          const tinted = isTinted(texture);
          if (tinted) planHasTinted = true;
          planRuns.push({
            key: first.key,
            order,
            length,
            first,
            last,
            texture,
            isTinted: tinted,
            tint,
            tint2,
            mode,
            blend: wantBlend,
            alpha: sAlpha[order],
            vertices: mesh.vertices as number[],
            indices: mesh.indices as number[],
            packed,
          });
        }
        lastRunMeshes.push(mesh);
        lastRunOrders.push(order);
        lastRunAlphas.push(sAlpha[order]);
        order = end;
        continue;
      }
      let total = 0;
      for (let i = order; i < end; i++) total += (poses[i] as NativeMeshPose).vertices.length;
      // A leaf key that vanished a few frames ago left a parked mesh: reuse it instead of
      // constructing a new one (and later destroying it: an O(n) display-list splice each).
      const recycled = mesh ? undefined : this.takeSpare();
      const holder = mesh ?? recycled;
      let vertices: number[];
      if (!holder || planRuns || holder.nativeSharedVertices) {
        vertices = new Array<number>(total);
      } else {
        vertices = holder.vertices as number[];
        if (vertices.length !== total) vertices = new Array<number>(total);
      }
      // Written in place: the triangle batcher streams every vertex each frame regardless.
      let at = 0;
      for (let i = order; i < end; i++) {
        const pose = poses[i] as NativeMeshPose;
        const src = pose.vertices,
          mat = pose.matrix;
        const ma = mat[0],
          mc = mat[1],
          mx = mat[2],
          mb = mat[3],
          md = mat[4],
          my = mat[5];
        const region = sRegion[i];
        if (region) {
          const pw = region.pageWidth,
            ph = region.pageHeight,
            rx = region.x,
            ry = region.y,
            rw = region.width,
            rh = region.height;
          for (let j = 0; j < src.length; j += 4) {
            const sx = src[j],
              sy = src[j + 1];
            vertices[at + j] = ma * sx + mc * sy + mx;
            vertices[at + j + 1] = mb * sx + md * sy + my;
            vertices[at + j + 2] = (src[j + 2] * pw - rx) / rw;
            vertices[at + j + 3] = (src[j + 3] * ph - ry) / rh;
          }
        } else {
          for (let j = 0; j < src.length; j += 4) {
            const sx = src[j],
              sy = src[j + 1];
            vertices[at + j] = ma * sx + mc * sy + mx;
            vertices[at + j + 1] = mb * sx + md * sy + my;
            vertices[at + j + 2] = src[j + 2];
            vertices[at + j + 3] = src[j + 3];
          }
        }
        at += src.length;
      }
      const indices = length === 1 ? nativeTriangles(vertices) : mergedTriangles(poses, order, end);
      const packed =
        planRuns && this.triangleBatcher
          ? packNativeQuadTriangles(vertices, indices, true)
          : undefined;
      if (recycled) {
        mesh = recycled;
        if (!assignDepth) runMeshes[order] = mesh;
        if (mesh.vertices !== vertices) mesh.vertices = vertices;
        if (mesh.indices !== indices) mesh.indices = indices;
        mesh.nativePacked = packed;
        // Always rebind: a parked mesh may hold a baked page evicted while it sat idle.
        mesh.setTexture(texture);
        retainTint(texture);
        this.meshes.set(first.key, mesh);
      } else if (!mesh) {
        mesh = new Phaser.GameObjects.Mesh2D(
          this.scene,
          x,
          y,
          texture,
          vertices,
          indices,
          true,
        ) as NativeMesh;
        mesh.nativePacked = packed;
        mesh.setOrigin(0, 0).setRenderAsTriangles(true);
        if (this.triangleBatcher) {
          Object.assign(mesh.customRenderNodes, { BatchHandlerTriangles: this.triangleBatcher });
          ensureFastNativeMeshStep(mesh);
        }
        if (!this.detached) this.scene.add.existing(mesh);
        this.meshes.set(first.key, mesh);
        if (!assignDepth) runMeshes[order] = mesh;
        retainTint(texture);
      } else {
        if (mesh.vertices !== vertices) mesh.vertices = vertices;
        if (mesh.indices !== indices) mesh.indices = indices;
        mesh.nativePacked = packed;
        if (mesh.texture.key !== texture) {
          releaseTint(mesh.texture.key);
          retainTint(texture);
          mesh.setTexture(texture);
        }
      }
      mesh.nativeKey = first.key;
      mesh.nativeStamp = stamp;
      mesh.nativePose = first;
      mesh.nativeRunLast = last;
      mesh.nativeRunLength = length;
      mesh.nativePending = pending;
      mesh.nativeSharedVertices = !!planRuns;
      mesh.nativeTint = tint;
      mesh.nativeTint2 = tint2;
      mesh.nativeTintMode = mode;
      if (mesh.tint !== tint) mesh.tint = tint;
      if (mesh.tint2 !== tint2) mesh.tint2 = tint2;
      if (mesh.tintMode !== mode) mesh.tintMode = mode;
      mesh.x = x;
      mesh.y = y;
      if (assignDepth && mesh.depth !== wantDepth) mesh.setDepth(wantDepth);
      if (mesh._alpha !== wantAlpha) {
        if (wantAlpha > 0 && wantAlpha <= 1 && mesh._alpha > 0) mesh._alpha = wantAlpha;
        else mesh.setAlpha(wantAlpha);
      }
      if (mesh.blendMode !== wantBlend) mesh.setBlendMode(wantBlend);
      mesh.nativeBlend = wantBlend;
      if (mode === NATIVE_ADDITIVE_TINT_MODE)
        mesh.nativeAdditiveBlend = this.additiveBlend;
      if (!mesh.visible) mesh.setVisible(true);
      if (planRuns) {
        const tinted = isTinted(texture);
        if (tinted) planHasTinted = true;
        planRuns.push({
          key: first.key,
          order,
          length,
          first,
          last,
          texture,
          isTinted: tinted,
          tint,
          tint2,
          mode,
          blend: wantBlend,
          alpha: sAlpha[order],
          vertices,
          indices,
          packed,
        });
      }
      lastRunMeshes.push(mesh);
      lastRunOrders.push(order);
      lastRunAlphas.push(sAlpha[order]);
      order = end;
    }
    if (planRuns) {
      compiledPlans.set(poses, {
        scene: this.scene,
        prefix: this.prefix,
        detached: this.detached,
        merge,
        gpuSaturate: this.gpuSaturate,
        additiveTint: this.additiveTint,
        hasTinted: planHasTinted,
        runs: planRuns,
      });
    }
    if (drawn !== this.meshes.size)
      for (const [key, mesh] of this.meshes)
        if ((mesh as NativeMesh).nativeStamp !== stamp) {
          releaseTint(mesh.texture.key);
          this.meshes.delete(key);
          this.park(mesh as NativeMesh);
        }
    if (drawn === 1 && firstDrawnKey !== undefined) {
      this.singleKey = firstDrawnKey;
      this.singleMesh = lastRunMeshes[0];
    } else {
      this.singleKey = undefined;
      this.singleMesh = undefined;
    }
    this.lastPoses = hadPending ? undefined : poses;
    this.lastMerge = merge;
    this.lastGpuSaturate = this.gpuSaturate;
  }
  /** Hidden spares stay on the display list (no splice) until a new leaf key needs one. */
  private park(mesh: NativeMesh) {
    mesh.nativePose = undefined;
    mesh.nativePacked = undefined;
    mesh.nativeKey = undefined;
    // A recycled mesh may serve another view: drop the tags its last owner attached.
    mesh.data?.reset();
    let pool = this.spare;
    let limit = SPARE_LIMIT;
    if (!this.detached) {
      pool = sceneSpares.get(this.scene) ?? [];
      if (!pool.length) sceneSpares.set(this.scene, pool);
      limit = SCENE_SPARE_LIMIT;
    }
    if (pool.length >= limit) {
      mesh.destroy();
      return;
    }
    if (mesh.visible) mesh.setVisible(false);
    pool.push(mesh);
  }
  private takeSpare(): NativeMesh | undefined {
    if (this.detached) return this.spare.pop();
    const pool = sceneSpares.get(this.scene);
    while (pool?.length) {
      const mesh = pool.pop()!;
      // Skip meshes the scene has since destroyed (shutdown sweeps the display list).
      if (mesh.scene === this.scene && mesh.displayList) return mesh;
    }
    return undefined;
  }
  /**
   * Hand every mesh to the spare pool instead of destroying it: a view that ends (an off-screen
   * unit, a landed shot, a finished particle) costs no display-list splice, and the next view
   * of any art takes the parked meshes back. Group content views (detached) still destroy.
   */
  retire() {
    this.singleKey = undefined;
    this.singleMesh = undefined;
    this.lastPoses = undefined;
    this.lastRunMeshes.length = 0;
    this.lastRunOrders.length = 0;
    this.lastRunAlphas.length = 0;
    for (const mesh of this.meshes.values()) {
      releaseTint(mesh.texture.key);
      this.park(mesh as NativeMesh);
    }
    this.meshes.clear();
  }
  clear() {
    this.singleKey = undefined;
    this.singleMesh = undefined;
    this.lastPoses = undefined;
    this.lastRunMeshes.length = 0;
    this.lastRunOrders.length = 0;
    this.lastRunAlphas.length = 0;
    for (const mesh of this.meshes.values()) {
      releaseTint(mesh.texture.key);
      mesh.destroy();
    }
    this.meshes.clear();
    for (const mesh of this.spare) mesh.destroy();
    this.spare.length = 0;
  }
  destroy() {
    this.clear();
  }
}
