import Phaser from 'phaser';

function textureSampleTree(lo: number, hi: number): string {
  if (lo + 1 >= hi) return `return texture2D(uMainSampler[${lo}], texCoord);`;
  const mid = (lo + hi) >> 1;
  const left = textureSampleTree(lo, mid);
  const right = textureSampleTree(mid, hi);
  return `#if TEXTURE_COUNT > ${mid}
if (outTexDatum < ${mid - 1}.5) {
${left}
} else {
${right}
}
#else
${left}
#endif`;
}

function stableTextureSampling(
  renderer: Phaser.Renderer.WebGL.WebGLRenderer,
  node: Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad,
) {
  const sampler = node.programManager.getAdditionsByTag('TEXTURE')[0];
  if (sampler) {
    // The engine compares an interpolated float texture ID with exact integers.
    // Rounding near IDs such as 3 and 5 can fall through to transparent black.
    // A balanced binary tree on half-integer boundaries keeps all pixels in the
    // intended texture slot in O(log2 N) comparisons (4 max for 16 samplers).
    const tree = textureSampleTree(0, Math.max(1, renderer.maxTextures));
    node.programManager.replaceAddition(sampler.name, {
      name: 'StableTextureSampling',
      // A distinct tag prevents Phaser replacing this sampler when it adjusts
      // batch sizes. Its TexCount addition still controls the active samplers.
      tags: ['StableTextureSampling'],
      additions: {
        fragmentHeader: `uniform sampler2D uMainSampler[TEXTURE_COUNT];
vec4 getTexture(vec2 texCoord) {
#if TEXTURE_COUNT == 1
return texture2D(uMainSampler[0], texCoord);
#else
${tree}
#endif
}`,
        fragmentProcess: 'vec4 fragColor = getTexture(texCoord);',
      },
    });
  }
}

import { NATIVE_ADDITIVE_TINT_MODE, NATIVE_COLOR_TINT_MODE } from './native-tint-modes';
export { NATIVE_ADDITIVE_TINT_MODE, NATIVE_COLOR_TINT_MODE };

/**
 * Triangle meshes extend Phaser's MULTIPLY tint mode with an additive term: `clamp(texel * tint +
 * tint2)` before premultiplication, i.e. the retained multiply/add color transform of a native
 * leaf, evaluated on the GPU instead of baking a recolored copy of its texture page. Mesh2D keeps
 * multiply in `tint` and add in `tint2` (0x000000 by default, which is plain MULTIPLY). The
 * additive mode draws additive parts in the normal blend state (see native-tint-modes.ts).
 */
const NATIVE_COLOR_BRANCH = `
    if (tintMode == ${NATIVE_COLOR_TINT_MODE}.0) {
        vec3 source = texture.a > 0.0 ? texture.rgb / texture.a : vec3(0.0);
        vec3 transformed = clamp(source * outTint.bgr + outTintEffect.bgr, 0.0, 1.0);
        float transformedAlpha = texture.a * outTint.a;
        return vec4(transformed * transformedAlpha, transformedAlpha);
    }
    // The mode byte arrives denormalized (x 255.0): compare with a tolerance, not equality.
    if (abs(tintMode - ${NATIVE_ADDITIVE_TINT_MODE}.0) < 0.5) {
        vec3 source = texture.a > 0.0 ? texture.rgb / texture.a : vec3(0.0);
        vec3 transformed = clamp(source * outTint.bgr + outTintEffect.bgr, 0.0, 1.0);
        return vec4(transformed * texture.a * outTint.a, 0.0);
    }
`;

/** Installs the native color branches; true when the node's tint shader carries them. */
function nativeColorTint(node: Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad) {
  const manager = node.programManager;
  const tint = manager.getAdditionsByTag('TINT')[0];
  const header = (tint?.additions as { fragmentHeader?: unknown } | undefined)?.fragmentHeader;
  if (!tint || typeof header !== 'string') return false;
  if (header.includes('NativeColorTint')) return true;
  const declaration = 'float tintMode = outTintEffect.a;';
  const at = header.indexOf(declaration);
  if (at < 0) return false;
  const end = at + declaration.length;
  manager.replaceAddition(tint.name, {
    ...tint,
    // Compiled programs are cached by addition names: a new name forces the new source.
    name: 'NativeColorTint',
    additions: {
      ...tint.additions,
      fragmentHeader: `// NativeColorTint\n${header.slice(0, end)}${NATIVE_COLOR_BRANCH}${header.slice(end)}`,
    },
  });
  return true;
}

/**
 * Pre-packed single-source quad/triangle geometry for `BatchHandlerQuad.batchTriangles`.
 * Every 16 floats encode 4 corners in Phaser's static Sprite EBO order `[1, 0, 2, 1, 2, 3]`
 * with `flipV` already baked into `v`:
 * - Paired strip triangles `(v0, v1, v2)` + `(v2, v1, v3)` pack as `[v0, v2, v1, v3]` ->
 *   Tri 1 `(v2, v0, v1)` (cyclic permutation, same winding/edges) and Tri 2 `(v2, v1, v3)`.
 * - Lone triangles `(v0, v1, v2)` pack as `[v1, v0, v2, v2]` -> Tri 1 `(v0, v1, v2)` + degenerate.
 * Because every slot uses the static Sprite EBO, the element buffer stays STATIC_DRAW forever.
 */
export interface PackedNativeQuads {
  data: Float32Array;
  count: number;
  flipV: boolean;
}

export function packNativeQuadTriangles(
  vertices: ArrayLike<number>,
  indices: ArrayLike<number>,
  flipV: boolean,
): PackedNativeQuads | undefined {
  const triangles = (indices.length / 4) | 0;
  if (triangles === 0) return undefined;
  let quads = 0;
  for (let i = 0; i < triangles; i++) {
    const i4 = i * 4;
    if (indices[i4 + 3] !== 0) return undefined;
    if (
      i + 1 < triangles &&
      indices[i4 + 7] === 0 &&
      indices[i4 + 4] === indices[i4 + 2] &&
      indices[i4 + 5] === indices[i4 + 1]
    ) {
      i++;
    }
    quads++;
  }
  const data = new Float32Array(quads * 16);
  let o = 0;
  for (let i = 0; i < triangles; i++) {
    const i4 = i * 4;
    const paired =
      i + 1 < triangles &&
      indices[i4 + 7] === 0 &&
      indices[i4 + 4] === indices[i4 + 2] &&
      indices[i4 + 5] === indices[i4 + 1];
    const v0 = indices[i4] * 4,
      v1 = indices[i4 + 1] * 4,
      v2 = indices[i4 + 2] * 4;
    if (paired) {
      const v3 = indices[i4 + 6] * 4;
      const t0 = vertices[v0 + 3],
        t1 = vertices[v1 + 3],
        t2 = vertices[v2 + 3],
        t3 = vertices[v3 + 3];
      data[o] = vertices[v0];
      data[o + 1] = vertices[v0 + 1];
      data[o + 2] = vertices[v0 + 2];
      data[o + 3] = flipV ? 1 - t0 : t0;
      data[o + 4] = vertices[v2];
      data[o + 5] = vertices[v2 + 1];
      data[o + 6] = vertices[v2 + 2];
      data[o + 7] = flipV ? 1 - t2 : t2;
      data[o + 8] = vertices[v1];
      data[o + 9] = vertices[v1 + 1];
      data[o + 10] = vertices[v1 + 2];
      data[o + 11] = flipV ? 1 - t1 : t1;
      data[o + 12] = vertices[v3];
      data[o + 13] = vertices[v3 + 1];
      data[o + 14] = vertices[v3 + 2];
      data[o + 15] = flipV ? 1 - t3 : t3;
      i++;
    } else {
      const t0 = vertices[v0 + 3],
        t1 = vertices[v1 + 3],
        t2 = vertices[v2 + 3];
      const x2 = vertices[v2],
        y2 = vertices[v2 + 1],
        u2 = vertices[v2 + 2],
        tv2 = flipV ? 1 - t2 : t2;
      data[o] = vertices[v1];
      data[o + 1] = vertices[v1 + 1];
      data[o + 2] = vertices[v1 + 2];
      data[o + 3] = flipV ? 1 - t1 : t1;
      data[o + 4] = vertices[v0];
      data[o + 5] = vertices[v0 + 1];
      data[o + 6] = vertices[v0 + 2];
      data[o + 7] = flipV ? 1 - t0 : t0;
      data[o + 8] = x2;
      data[o + 9] = y2;
      data[o + 10] = u2;
      data[o + 11] = tv2;
      data[o + 12] = x2;
      data[o + 13] = y2;
      data[o + 14] = u2;
      data[o + 15] = tv2;
    }
    o += 16;
  }
  return { data, count: quads, flipV };
}

/** Shared default render options for unlit, non-pixel-art NativeMesh draws. */
export const NATIVE_DEFAULT_RENDER_OPTIONS = {
  alphaStrategy: undefined as unknown,
  multiTexturing: true,
  lighting: false,
  smoothPixelArt: false,
};

/** Carry native tint2 and combine adjacent strip triangles onto the static Sprite EBO. */
function batchTrianglesWithTint2(
  node: Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad,
  asQuads = false,
) {
  const getTint = Phaser.Renderer.WebGL.Utils.getTintAppendFloatAlpha;
  type RenderOptions = {
    alphaStrategy: unknown;
    multiTexturing?: boolean;
    lighting?: unknown;
    smoothPixelArt?: unknown;
  };
  type Batcher = {
    instanceCount: number;
    manager: { setCurrentBatchNode(node: unknown, context: unknown): void };
    renderOptions: RenderOptions;
    updateRenderOptions(options: unknown): void;
    _renderOptionsChanged: boolean;
    run(context: unknown): void;
    updateShaderConfig(): void;
    floatsPerInstance: number;
    instancesPerBatch: number;
    vertexBufferLayout: { buffer: { viewF32: Float32Array; viewU32: Uint32Array } };
    batchTextures(texture: unknown, options: unknown): number;
    currentBatchEntry: { count: number };
    batchTriangles: unknown;
  };
  type Transformer = {
    setupMatrix(context: unknown, object: unknown, parent: unknown): { matrix: ArrayLike<number> };
    /** Set by setupMatrix: whether this object's vertices snap to whole device pixels. */
    _roundVertices: boolean;
  };
  type TriangleObject = {
    x: number;
    y: number;
    rotation: number;
    scaleX: number;
    scaleY: number;
    scrollFactorX: number;
    scrollFactorY: number;
    vertexRoundMode?: string;
    flipV: boolean;
    tintMode: number;
    tint: number;
    tint2?: number;
    _alpha?: number;
    alpha: number;
    nativePacked?: PackedNativeQuads;
    texture: { source: { glTexture: { batchUnit: number } }[] };
  };
  type DrawingCtx = {
    alphaStrategy: unknown;
    useCanvas?: boolean;
    camera?: {
      roundPixels: boolean;
      getViewMatrix?: (forceComposite: boolean) => { matrix: ArrayLike<number> };
    };
  };
  (node as unknown as Batcher).batchTriangles = function (
    this: Batcher,
    drawingContext: DrawingCtx,
    gameObject: TriangleObject,
    parentMatrix: unknown,
    transformerNode: Transformer,
    vertices: ArrayLike<number>,
    indices: ArrayLike<number>,
    renderOptions: RenderOptions,
  ) {
    if (this.instanceCount === 0) this.manager.setCurrentBatchNode(this, drawingContext);
    const alphaStrategy = drawingContext.alphaStrategy;
    renderOptions.alphaStrategy = alphaStrategy;
    const curOpts = this.renderOptions;
    if (
      curOpts.alphaStrategy !== alphaStrategy ||
      curOpts.multiTexturing !== renderOptions.multiTexturing ||
      curOpts.lighting !== renderOptions.lighting ||
      curOpts.smoothPixelArt !== renderOptions.smoothPixelArt
    ) {
      this.updateRenderOptions(renderOptions);
      if (this._renderOptionsChanged) {
        this.run(drawingContext);
        this.updateShaderConfig();
      }
    }
    let ma: number, mb: number, mc: number, md: number, mtx: number, mty: number;
    let round: boolean;
    // Every native mesh sits unrotated at unit scale and scrollFactor 1 outside containers:
    // inline camera view-matrix translation directly, skipping copyWithScrollFactorFrom,
    // applyITRS (Math.cos/sin) and matrix multiplication on every mesh every frame.
    if (
      !parentMatrix &&
      gameObject.rotation === 0 &&
      gameObject.scaleX === 1 &&
      gameObject.scaleY === 1 &&
      gameObject.scrollFactorX === 1 &&
      gameObject.scrollFactorY === 1 &&
      drawingContext.camera?.getViewMatrix
    ) {
      const cam = drawingContext.camera!;
      const vm = cam.getViewMatrix!(!drawingContext.useCanvas).matrix;
      ma = vm[0];
      mb = vm[1];
      mc = vm[2];
      md = vm[3];
      const gx = gameObject.x,
        gy = gameObject.y;
      if (mb === 0 && mc === 0) {
        mtx = ma * gx + vm[4];
        mty = md * gy + vm[5];
      } else {
        mtx = ma * gx + mc * gy + vm[4];
        mty = mb * gx + md * gy + vm[5];
      }
      const vrm = gameObject.vertexRoundMode;
      if (vrm === 'off' || vrm === undefined) {
        round = false;
      } else if (vrm === 'safeAuto') {
        round = cam.roundPixels && ma === 1 && mb === 0 && mc === 0 && md === 1;
      } else if (vrm === 'fullAuto') {
        round = cam.roundPixels;
      } else if (vrm === 'safe') {
        round = ma === 1 && mb === 0 && mc === 0 && md === 1;
      } else {
        round = vrm === 'full';
      }
    } else {
      const calc = transformerNode.setupMatrix(drawingContext, gameObject, parentMatrix).matrix;
      ma = calc[0];
      mb = calc[1];
      mc = calc[2];
      md = calc[3];
      mtx = calc[4];
      mty = calc[5];
      round = transformerNode._roundVertices;
    }
    // A camera with no rotation over an unrotated mesh — every native part in the battle — leaves
    // the off-diagonal terms at zero, so each vertex is a scale and an offset per axis.
    const upright = mb === 0 && mc === 0;
    const flipV = gameObject.flipV;
    const tint = getTint(
      gameObject.tint,
      gameObject._alpha !== undefined ? gameObject._alpha : gameObject.alpha,
    );
    const tint2 = ((gameObject.tintMode << 24) | ((gameObject.tint2 ?? 0) & 0xffffff)) >>> 0;
    const sources = gameObject.texture.source;
    const floatsPerInstance = this.floatsPerInstance;
    const instancesPerBatch = this.instancesPerBatch;
    const buffer = this.vertexBufferLayout.buffer;
    const viewF32 = buffer.viewF32,
      viewU32 = buffer.viewU32;
    const fast = upright && !round;
    // Branchless linear Float32Array streaming path for pre-packed single-source NativeMeshes.
    const packed = asQuads && fast ? gameObject.nativePacked : undefined;
    if (packed && packed.flipV === flipV) {
      const glTex = sources[0].glTexture;
      let textureDatum =
        curOpts.multiTexturing && glTex.batchUnit !== -1
          ? glTex.batchUnit
          : this.batchTextures(glTex, renderOptions);
      const pq = packed.data;
      const total = packed.count;
      let q = 0;
      let p = 0;
      while (q < total) {
        let avail = instancesPerBatch - this.instanceCount;
        if (avail === 0) {
          this.run(drawingContext);
          textureDatum = this.batchTextures(glTex, renderOptions);
          avail = instancesPerBatch;
        }
        const rem = total - q;
        const chunk = rem < avail ? rem : avail;
        const startInst = this.instanceCount;
        const endInst = startInst + chunk;
        let o = startInst * floatsPerInstance;
        const endP = p + chunk * 16;
        for (; p < endP; p += 16) {
          viewF32[o] = ma * pq[p] + mtx;
          viewF32[o + 1] = md * pq[p + 1] + mty;
          viewF32[o + 2] = pq[p + 2];
          viewF32[o + 3] = pq[p + 3];
          viewF32[o + 4] = textureDatum;
          viewU32[o + 5] = tint2;
          viewU32[o + 6] = tint;

          viewF32[o + 7] = ma * pq[p + 4] + mtx;
          viewF32[o + 8] = md * pq[p + 5] + mty;
          viewF32[o + 9] = pq[p + 6];
          viewF32[o + 10] = pq[p + 7];
          viewF32[o + 11] = textureDatum;
          viewU32[o + 12] = tint2;
          viewU32[o + 13] = tint;

          viewF32[o + 14] = ma * pq[p + 8] + mtx;
          viewF32[o + 15] = md * pq[p + 9] + mty;
          viewF32[o + 16] = pq[p + 10];
          viewF32[o + 17] = pq[p + 11];
          viewF32[o + 18] = textureDatum;
          viewU32[o + 19] = tint2;
          viewU32[o + 20] = tint;

          viewF32[o + 21] = ma * pq[p + 12] + mtx;
          viewF32[o + 22] = md * pq[p + 13] + mty;
          viewF32[o + 23] = pq[p + 14];
          viewF32[o + 24] = pq[p + 15];
          viewF32[o + 25] = textureDatum;
          viewU32[o + 26] = tint2;
          viewU32[o + 27] = tint;

          o += 28;
        }
        this.instanceCount = endInst;
        this.currentBatchEntry.count += chunk;
        q += chunk;
        if (endInst === instancesPerBatch) {
          this.run(drawingContext);
          if (q < total) textureDatum = this.batchTextures(glTex, renderOptions);
        }
      }
      return;
    }
    const triangles = (indices.length / 4) | 0;
    // A mesh nearly always draws from one texture source: resolving the slot again per triangle
    // is a call into the texture batcher for an answer that has not changed.
    let lastSource = -1;
    let textureDatum = 0;
    for (let i = 0; i < triangles; i++) {
      const i4 = i * 4;
      const source = indices[i4 + 3];
      if (source !== lastSource) {
        const glTex = sources[source].glTexture;
        textureDatum =
          curOpts.multiTexturing && glTex.batchUnit !== -1
            ? glTex.batchUnit
            : this.batchTextures(glTex, renderOptions);
        lastSource = source;
      }
      const baseOffset = this.instanceCount * floatsPerInstance;
      const paired =
        asQuads &&
        i + 1 < triangles &&
        indices[i4 + 7] === source &&
        indices[i4 + 4] === indices[i4 + 2] &&
        indices[i4 + 5] === indices[i4 + 1];
      if (fast) {
        const v0 = indices[i4] * 4,
          v1 = indices[i4 + 1] * 4,
          v2 = indices[i4 + 2] * 4;
        if (paired) {
          // Static Sprite EBO [1, 0, 2, 1, 2, 3] with slots [v0, v2, v1, v3].
          const v3 = indices[i4 + 6] * 4;
          let o = baseOffset;
          const t0 = vertices[v0 + 3],
            t1 = vertices[v1 + 3],
            t2 = vertices[v2 + 3],
            t3 = vertices[v3 + 3];
          viewF32[o] = ma * vertices[v0] + mtx;
          viewF32[o + 1] = md * vertices[v0 + 1] + mty;
          viewF32[o + 2] = vertices[v0 + 2];
          viewF32[o + 3] = flipV ? 1 - t0 : t0;
          viewF32[o + 4] = textureDatum;
          viewU32[o + 5] = tint2;
          viewU32[o + 6] = tint;
          o += 7;
          viewF32[o] = ma * vertices[v2] + mtx;
          viewF32[o + 1] = md * vertices[v2 + 1] + mty;
          viewF32[o + 2] = vertices[v2 + 2];
          viewF32[o + 3] = flipV ? 1 - t2 : t2;
          viewF32[o + 4] = textureDatum;
          viewU32[o + 5] = tint2;
          viewU32[o + 6] = tint;
          o += 7;
          viewF32[o] = ma * vertices[v1] + mtx;
          viewF32[o + 1] = md * vertices[v1 + 1] + mty;
          viewF32[o + 2] = vertices[v1 + 2];
          viewF32[o + 3] = flipV ? 1 - t1 : t1;
          viewF32[o + 4] = textureDatum;
          viewU32[o + 5] = tint2;
          viewU32[o + 6] = tint;
          o += 7;
          viewF32[o] = ma * vertices[v3] + mtx;
          viewF32[o + 1] = md * vertices[v3 + 1] + mty;
          viewF32[o + 2] = vertices[v3 + 2];
          viewF32[o + 3] = flipV ? 1 - t3 : t3;
          viewF32[o + 4] = textureDatum;
          viewU32[o + 5] = tint2;
          viewU32[o + 6] = tint;
        } else if (asQuads) {
          // Sprite vertex order is BL, TL, BR, TR: b, a, c, c draws the original a, b, c.
          const t0 = vertices[v0 + 3],
            t1 = vertices[v1 + 3],
            t2 = vertices[v2 + 3];
          const x2 = ma * vertices[v2] + mtx,
            y2 = md * vertices[v2 + 1] + mty,
            u2 = vertices[v2 + 2],
            tv2 = flipV ? 1 - t2 : t2;
          let o = baseOffset;
          viewF32[o] = ma * vertices[v1] + mtx;
          viewF32[o + 1] = md * vertices[v1 + 1] + mty;
          viewF32[o + 2] = vertices[v1 + 2];
          viewF32[o + 3] = flipV ? 1 - t1 : t1;
          viewF32[o + 4] = textureDatum;
          viewU32[o + 5] = tint2;
          viewU32[o + 6] = tint;
          o += 7;
          viewF32[o] = ma * vertices[v0] + mtx;
          viewF32[o + 1] = md * vertices[v0 + 1] + mty;
          viewF32[o + 2] = vertices[v0 + 2];
          viewF32[o + 3] = flipV ? 1 - t0 : t0;
          viewF32[o + 4] = textureDatum;
          viewU32[o + 5] = tint2;
          viewU32[o + 6] = tint;
          o += 7;
          viewF32[o] = x2;
          viewF32[o + 1] = y2;
          viewF32[o + 2] = u2;
          viewF32[o + 3] = tv2;
          viewF32[o + 4] = textureDatum;
          viewU32[o + 5] = tint2;
          viewU32[o + 6] = tint;
          o += 7;
          viewF32[o] = x2;
          viewF32[o + 1] = y2;
          viewF32[o + 2] = u2;
          viewF32[o + 3] = tv2;
          viewF32[o + 4] = textureDatum;
          viewU32[o + 5] = tint2;
          viewU32[o + 6] = tint;
        } else {
          const t0 = vertices[v0 + 3],
            t1 = vertices[v1 + 3],
            t2 = vertices[v2 + 3];
          let o = baseOffset;
          viewF32[o] = ma * vertices[v0] + mtx;
          viewF32[o + 1] = md * vertices[v0 + 1] + mty;
          viewF32[o + 2] = vertices[v0 + 2];
          viewF32[o + 3] = flipV ? 1 - t0 : t0;
          viewF32[o + 4] = textureDatum;
          viewU32[o + 5] = tint2;
          viewU32[o + 6] = tint;
          o += 7;
          viewF32[o] = ma * vertices[v1] + mtx;
          viewF32[o + 1] = md * vertices[v1 + 1] + mty;
          viewF32[o + 2] = vertices[v1 + 2];
          viewF32[o + 3] = flipV ? 1 - t1 : t1;
          viewF32[o + 4] = textureDatum;
          viewU32[o + 5] = tint2;
          viewU32[o + 6] = tint;
          o += 7;
          viewF32[o] = ma * vertices[v2] + mtx;
          viewF32[o + 1] = md * vertices[v2 + 1] + mty;
          viewF32[o + 2] = vertices[v2 + 2];
          viewF32[o + 3] = flipV ? 1 - t2 : t2;
          viewF32[o + 4] = textureDatum;
          viewU32[o + 5] = tint2;
          viewU32[o + 6] = tint;
        }
      } else {
        for (let corner = 0; corner < (paired ? 4 : 3); corner++) {
          // Paired: [v0, v2, v1, v3] -> swap corners 1 & 2. Lone: [v1, v0, v2, v2] -> swap 0 & 1.
          const target = paired
            ? corner === 1 || corner === 2
              ? 3 - corner
              : corner
            : asQuads && corner < 2
              ? 1 - corner
              : corner;
          let offset = baseOffset + target * 7;
          const v = indices[paired && corner === 3 ? i4 + 6 : i4 + corner] * 4;
          const vx = vertices[v],
            vy = vertices[v + 1];
          let x: number, y: number;
          if (upright) {
            x = ma * vx + mtx;
            y = md * vy + mty;
          } else {
            x = ma * vx + mc * vy + mtx;
            y = mb * vx + md * vy + mty;
          }
          if (round) {
            x = Math.round(x);
            y = Math.round(y);
          }
          const texV = vertices[v + 3];
          viewF32[offset++] = x;
          viewF32[offset++] = y;
          viewF32[offset++] = vertices[v + 2];
          viewF32[offset++] = flipV ? 1 - texV : texV;
          viewF32[offset++] = textureDatum;
          viewU32[offset++] = tint2;
          viewU32[offset++] = tint;
        }
        if (asQuads && !paired)
          // Copy all seven attribute words exactly; transform each source vertex only once.
          viewU32.copyWithin(baseOffset + 21, baseOffset + 14, baseOffset + 21);
      }
      if (paired) i++;
      this.instanceCount++;
      this.currentBatchEntry.count++;
      if (this.instanceCount === instancesPerBatch) {
        this.run(drawingContext);
        // A flush can rebind textures, so the cached slot no longer stands.
        lastSource = -1;
      }
    }
  };
}

/** The texture count a sub-batch's shader is compiled for: a power of two, capped at `max`. */
export function textureBucket(count: number, max: number) {
  if (count <= 1) return 1;
  return Math.min(max, 2 ** Math.ceil(Math.log2(count)));
}

type ShaderAddition = { name: string; tags?: string[]; disable?: boolean };
type BucketedNode = {
  finalizeTextureCount(count: number): void;
  programManager: {
    currentConfig: { base: unknown; additions: ShaderAddition[]; features: string[] };
    getCurrentProgramSuite(): unknown;
  };
  textureBuckets?: true;
};
/**
 * Phaser compiles its batch shader once for every texture count a sub-batch happens to use (1 up
 * to the GPU's limit, usually 16), and each is a blocking program link the first time that count
 * occurs: in play, when a busier battle first puts more textures in one batch. Counts round up
 * to a power of two instead, which is always safe: every sampler slot is bound to a texture unit
 * at startup and each vertex carries the index of the one it reads, so extra slots are never
 * sampled. The first draw with a new shader configuration also links all of its buckets at once,
 * so for the configurations the village uses the links land behind the loading screen.
 */
function bucketTextureCounts(
  renderer: Phaser.Renderer.WebGL.WebGLRenderer,
  target: Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad,
) {
  const node = target as unknown as BucketedNode;
  if (node.textureBuckets || typeof node.finalizeTextureCount !== 'function') return;
  node.textureBuckets = true;
  const finalize = node.finalizeTextureCount;
  const max = Math.max(1, renderer.maxTextures);
  const buckets: number[] = [];
  for (let count = 1; count < max; count *= 2) buckets.push(count);
  buckets.push(max);
  const factory = renderer.shaderProgramFactory as unknown as {
    getKey(base: unknown, additions: ShaderAddition[], features: string[]): string;
  };
  const warmed = new Set<string>();
  let configDirty = true;
  const origUpdateConfig = (node as unknown as { updateShaderConfig?: () => void })
    .updateShaderConfig;
  if (typeof origUpdateConfig === 'function') {
    (node as unknown as { updateShaderConfig: () => void }).updateShaderConfig = function (
      this: unknown,
    ) {
      configDirty = true;
      return origUpdateConfig.call(this);
    };
  }
  const pm = node.programManager as unknown as Record<string, ((...a: unknown[]) => unknown) | undefined>;
  for (const method of [
    'addAddition',
    'replaceAddition',
    'removeAddition',
    'addFeature',
    'removeFeature',
    'clearFeatures',
  ]) {
    const orig = pm[method];
    if (typeof orig === 'function') {
      pm[method] = function (this: unknown, ...args: unknown[]) {
        configDirty = true;
        return orig.apply(this, args);
      };
    }
  }
  let warming = false;
  node.finalizeTextureCount = function (this: BucketedNode, count: number) {
    const bucket = textureBucket(count, max);
    finalize.call(this, bucket);
    if (!configDirty || warming) return;
    const manager = this.programManager;
    const config = manager.currentConfig;
    if (!config) return;
    configDirty = false;
    // The configuration without its texture-count additions.
    const signature = factory.getKey(
      config.base,
      config.additions.filter(
        (addition) => !addition.tags?.some((tag) => tag === 'TexCount' || tag === 'TEXTURE'),
      ),
      [...(config.features ?? [])],
    );
    if (warmed.has(signature)) return;
    warmed.add(signature);
    warming = true;
    try {
      for (const other of buckets) {
        if (other === bucket) continue;
        finalize.call(this, other);
        manager.getCurrentProgramSuite();
      }
      finalize.call(this, bucket);
    } finally {
      warming = false;
      configDirty = false;
    }
  };
}

const configuredTriangles = new WeakMap<Phaser.Renderer.WebGL.WebGLRenderer, boolean>();
/**
 * Native polygon meshes share the sprite sampler and need the same slot fix; they also get the
 * GPU source-color tint. Shader additions and the batcher override live on the render node (and
 * survive context restore), so this runs once per renderer. Returns whether the triangle shader
 * carries the native tint branches (false for test doubles without a tint addition).
 */
export function configureNativeTriangleRendering(renderer: Phaser.Renderer.WebGL.WebGLRenderer) {
  const known = configuredTriangles.get(renderer);
  if (known !== undefined) return known;
  const node = renderer.renderNodes.getNode(
    'BatchHandlerTri',
  ) as Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad;
  stableTextureSampling(renderer, node);
  bucketTextureCounts(renderer, node);
  const supported = nativeColorTint(node);
  batchTrianglesWithTint2(node);
  configuredTriangles.set(renderer, supported);
  return supported;
}

const configuredQuadColor = new WeakMap<Phaser.Renderer.WebGL.WebGLRenderer, boolean>();
/**
 * Sprite quads (blend-group buffer images) get the same GPU multiply/add color as native meshes,
 * so a colored group needs no filter pass. Returns false when the renderer's quad shader has no
 * tint branch to extend (test doubles): callers then keep their filter path.
 */
export function configureNativeQuadColor(renderer: Phaser.Renderer.WebGL.WebGLRenderer) {
  const known = configuredQuadColor.get(renderer);
  if (known !== undefined) return known;
  let supported = false;
  try {
    const node = renderer.renderNodes?.getNode('BatchHandlerQuad') as
      Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad | undefined;
    if (node?.programManager) supported = nativeColorTint(node);
  } catch {
    supported = false;
  }
  configuredQuadColor.set(renderer, supported);
  return supported;
}

const sharedTriangleNodes = new WeakMap<
  Phaser.Renderer.WebGL.WebGLRenderer,
  Phaser.Renderer.WebGL.RenderNodes.BatchHandlerTri | undefined
>();
/**
 * Native strips share the sprite batch. Adjacent a,b,c / c,b,d triangles use four vertices
 * with their original index order; a lone triangle uses b,a,c,c with a degenerate second.
 * Source UVs, color words and sprite indices stay intact across shared-batch flushes.
 */
export function nativeQuadTriangleBatcher(renderer: Phaser.Renderer.WebGL.WebGLRenderer) {
  if (sharedTriangleNodes.has(renderer)) return sharedTriangleNodes.get(renderer);
  const quad = renderer.renderNodes?.getNode('BatchHandlerQuad') as
    Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad | undefined;
  // Presentation doubles without real buffers retain the ordinary triangle path.
  if (
    !quad?.indexBuffer?.dataBuffer ||
    !quad.vertexBufferLayout?.buffer ||
    !configureNativeQuadColor(renderer)
  ) {
    sharedTriangleNodes.set(renderer, undefined);
    return undefined;
  }
  configureQuadRendering(renderer);
  batchTrianglesWithTint2(quad, true);
  const node = quad as Phaser.Renderer.WebGL.RenderNodes.BatchHandlerTri;
  sharedTriangleNodes.set(renderer, node);
  return node;
}

/** Keep Phaser's sprite batching, but avoid degenerate triangles between sprites. */
export function configureQuadRendering(renderer: Phaser.Renderer.WebGL.WebGLRenderer) {
  const node = renderer.renderNodes.getNode(
    'BatchHandlerQuad',
  ) as Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad;
  stableTextureSampling(renderer, node);
  bucketTextureCounts(renderer, node);
  if (node.topology === renderer.gl.TRIANGLES) return;

  // Phaser 4.2.1 stores each quad as BL, TL, BR, TR. Its default strip uses
  // six indices, including repeated endpoints that join consecutive quads.
  // Two independent triangles use the same buffer size, diagonal and pixels,
  // without sending the intervening degenerate triangles to the rasterizer.
  const indices = new Uint16Array(node.indexBuffer.dataBuffer);
  for (let i = 0; i < indices.length; i += 6) {
    const vertex = (i / 6) * 4;
    indices.set([vertex + 1, vertex, vertex + 2, vertex + 1, vertex + 2, vertex + 3], i);
  }
  // Element-buffer bindings belong to the active VAO. Upload outside any VAO
  // and force the binding, so initialization after an earlier draw is safe too.
  renderer.glWrapper.update(
    // Phaser accepts null to unbind a VAO; its declaration omits null.
    {
      vao: null as unknown as Phaser.Renderer.WebGL.Wrappers.WebGLVAOWrapper,
      bindings: { elementArrayBuffer: node.indexBuffer },
    },
    true,
  );
  node.indexBuffer.update();
  node.topology = renderer.gl.TRIANGLES;
}
