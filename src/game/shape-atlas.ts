import Phaser from 'phaser';
import {
  NATIVE_DEFAULT_RENDER_OPTIONS,
  nativeQuadTriangleBatcher,
  type PackedNativeQuads,
} from './quad-renderer';

/** A vector shape baked once into a shared canvas page. */
export interface BakedShape {
  key: string;
  frame: string;
  /** Anchor inside the frame, as Phaser origins. */
  originX: number;
  originY: number;
  /** Texture pixels per world pixel; draw at `scale / resolution`. */
  resolution: number;
}

interface Page {
  key: string;
  texture: Phaser.Textures.CanvasTexture;
  x: number;
  y: number;
  row: number;
  dirtyLeft: number;
  dirtyTop: number;
  dirtyRight: number;
  dirtyBottom: number;
}

/**
 * Bakes Graphics drawings into shared canvas pages, so per-frame art is textured quads that
 * batch together instead of Graphics paths Phaser re-triangulates (earcut) every frame.
 * Shapes are drawn at `resolution` texture pixels per world pixel to stay sharp when zoomed in.
 * Canvas pages survive WebGL context loss (Phaser re-uploads them from their canvas).
 */
export class ShapeAtlas {
  private shapes = new Map<string, BakedShape>();
  private pages: Page[] = [];
  private painter?: Phaser.GameObjects.Graphics;
  private subCanvas?: HTMLCanvasElement;
  private subCtx?: CanvasRenderingContext2D | null;
  constructor(
    private scene: Phaser.Scene,
    private prefix = 'baked-shapes',
    private size = 1024,
    private resolution = 3,
  ) {}

  has(name: string) {
    return this.shapes.has(name);
  }

  get pageCount() {
    return this.pages.length;
  }

  /**
   * Copies a `(0, 0, sw, sh)` region from an offscreen canvas into the shared atlas with 1px
   * transparent padding and schedules a dirty-rect `gl.texSubImage2D` upload.
   */
  canvasRegion(
    name: string,
    src: HTMLCanvasElement,
    sw: number,
    sh: number,
    resolution = 1,
  ): BakedShape {
    const existing = this.shapes.get(name);
    if (existing) return existing;
    const cw = Math.max(1, Math.min(this.size - 2, Math.ceil(sw))),
      ch = Math.max(1, Math.min(this.size - 2, Math.ceil(sh)));
    const w = cw + 2,
      h = ch + 2;
    const page = this.allocate(w, h);
    const ctx = page.texture.context;
    ctx.clearRect(page.x, page.y, w, h);
    ctx.drawImage(src, 0, 0, cw, ch, page.x + 1, page.y + 1, cw, ch);
    page.texture.add(name, 0, page.x, page.y, w, h);
    this.markDirty(page, page.x, page.y, w, h);
    page.x += w;
    page.row = Math.max(page.row, h);
    const shape: BakedShape = {
      key: page.key,
      frame: name,
      originX: 0.5,
      originY: 0.5,
      resolution,
    };
    this.shapes.set(name, shape);
    return shape;
  }

  /**
   * Returns the named shape, baking it on first use. `left, top, width, height` bound the
   * drawing in world pixels around its anchor (0, 0); `draw` paints it in those coordinates.
   */
  shape(
    name: string,
    left: number,
    top: number,
    width: number,
    height: number,
    draw: (g: Phaser.GameObjects.Graphics) => void,
  ): BakedShape {
    const existing = this.shapes.get(name);
    if (existing) return existing;
    // Large shapes bake at a lower density so they still fit one page.
    const resolution = Math.min(
      this.resolution,
      (this.size - 4) / Math.max(1, width),
      (this.size - 4) / Math.max(1, height),
    );
    const w = Math.ceil(width * resolution) + 2,
      h = Math.ceil(height * resolution) + 2;
    const page = this.allocate(w, h);
    const g = (this.painter ??= this.scene.make.graphics({}, false));
    g.clear();
    g.save();
    // One transparent texel of padding on every side keeps linear filtering from bleeding.
    g.translateCanvas(page.x + 1 - left * resolution, page.y + 1 - top * resolution);
    g.scaleCanvas(resolution, resolution);
    draw(g);
    g.restore();
    g.generateTexture(page.texture.getSourceImage() as HTMLCanvasElement, this.size, this.size);
    g.clear();
    page.texture.add(name, 0, page.x, page.y, w, h);
    this.markDirty(page, page.x, page.y, w, h);
    page.x += w;
    page.row = Math.max(page.row, h);
    const shape = {
      key: page.key,
      frame: name,
      originX: (1 - left * resolution) / w,
      originY: (1 - top * resolution) / h,
      resolution,
    };
    this.shapes.set(name, shape);
    return shape;
  }

  /**
   * Uploads only the dirty sub-rectangle of a changed page once, just before the frame renders.
   * Refreshing the full 1024² page (4 MB) via texImage2D stalled mid-battle frames whenever a
   * new combat/spell shape was first drawn.
   */
  private dirty = new Set<Page>();
  private markDirty(page: Page, x: number, y: number, w: number, h: number) {
    if (!this.dirty.size)
      this.scene.game.events.once(Phaser.Core.Events.PRE_RENDER, this.flush, this);
    if (x < page.dirtyLeft) page.dirtyLeft = x;
    if (y < page.dirtyTop) page.dirtyTop = y;
    if (x + w > page.dirtyRight) page.dirtyRight = x + w;
    if (y + h > page.dirtyBottom) page.dirtyBottom = y + h;
    this.dirty.add(page);
  }
  private flush() {
    const renderer = this.scene.game?.renderer as
      | (Phaser.Renderer.WebGL.WebGLRenderer & {
          gl?: WebGLRenderingContext;
          glTextureUnits?: { bind(t: unknown, unit: number): void };
          glWrapper?: {
            updateTexturing(state: {
              texturing: { flipY: boolean; premultiplyAlpha: boolean };
            }): void;
          };
        })
      | undefined;
    const gl = renderer?.gl;
    for (const page of this.dirty) {
      if (!this.scene.textures.exists(page.key)) continue;
      const dl = page.dirtyLeft,
        dt = page.dirtyTop,
        dr = page.dirtyRight,
        db = page.dirtyBottom;
      page.dirtyLeft = page.dirtyTop = Infinity;
      page.dirtyRight = page.dirtyBottom = 0;
      const dw = dr - dl,
        dh = db - dt;
      if (dw <= 0 || dh <= 0) continue;
      const source = page.texture.source?.[0];
      const glTex = source?.glTexture as
        | {
            webGLTexture?: WebGLTexture | null;
            flipY: boolean;
            pma: boolean;
            format: number;
            mipLevel: number;
            minFilter: number;
            generateMipmap(): void;
          }
        | undefined;
      if (
        gl &&
        !gl.isContextLost() &&
        glTex?.webGLTexture &&
        renderer?.glTextureUnits &&
        renderer?.glWrapper &&
        dw * dh * 2 < this.size * this.size
      ) {
        const sub = (this.subCanvas ??= document.createElement('canvas'));
        if (sub.width !== dw) sub.width = dw;
        if (sub.height !== dh) sub.height = dh;
        const ctx = (this.subCtx ??= sub.getContext('2d'));
        if (ctx) {
          ctx.clearRect(0, 0, dw, dh);
          ctx.drawImage(
            page.texture.getSourceImage() as HTMLCanvasElement,
            dl,
            dt,
            dw,
            dh,
            0,
            0,
            dw,
            dh,
          );
          renderer.glTextureUnits.bind(glTex, 0);
          renderer.glWrapper.updateTexturing({
            texturing: { flipY: glTex.flipY, premultiplyAlpha: glTex.pma },
          });
          const yOffset = glTex.flipY ? this.size - dt - dh : dt;
          gl.texSubImage2D(
            gl.TEXTURE_2D,
            glTex.mipLevel,
            dl,
            yOffset,
            glTex.format,
            gl.UNSIGNED_BYTE,
            sub,
          );
          if (glTex.minFilter !== gl.LINEAR && glTex.minFilter !== gl.NEAREST)
            glTex.generateMipmap();
          continue;
        }
      }
      page.texture.refresh();
    }
    this.dirty.clear();
  }

  private allocate(w: number, h: number) {
    let page = this.pages.at(-1);
    if (page && page.x + w > this.size) {
      page.x = 0;
      page.y += page.row;
      page.row = 0;
    }
    if (!page || page.y + h > this.size) {
      const key = `${this.prefix}-${this.pages.length}`;
      if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
      const texture = this.scene.textures.createCanvas(key, this.size, this.size)!;
      page = {
        key,
        texture,
        x: 0,
        y: 0,
        row: 0,
        dirtyLeft: Infinity,
        dirtyTop: Infinity,
        dirtyRight: 0,
        dirtyBottom: 0,
      };
      this.pages.push(page);
    }
    return page;
  }

  destroy() {
    this.scene.game.events.off(Phaser.Core.Events.PRE_RENDER, this.flush, this);
    this.dirty.clear();
    this.painter?.destroy();
    this.painter = undefined;
    this.subCanvas = undefined;
    this.subCtx = undefined;
    for (const page of this.pages)
      if (this.scene.textures.exists(page.key)) this.scene.textures.remove(page.key);
    this.pages = [];
    this.shapes.clear();
  }
}

/** Places a baked shape on an image: frame, anchor and world scale. */
export function applyShape(
  image: Phaser.GameObjects.Image,
  shape: BakedShape,
  scaleX = 1,
  scaleY = scaleX,
) {
  if (image.texture.key !== shape.key || image.frame.name !== shape.frame)
    image.setTexture(shape.key, shape.frame);
  if (image.originX !== shape.originX || image.originY !== shape.originY)
    image.setOrigin(shape.originX, shape.originY);
  const sx = scaleX / shape.resolution,
    sy = scaleY / shape.resolution;
  if (image.scaleX !== sx || image.scaleY !== sy) image.setScale(sx, sy);
  return image;
}

/**
 * A per-frame pool of baked-shape images at one depth: `begin`, `put` each shape drawn this
 * frame, `end` hides the leftovers. Replaces Graphics layers that were cleared and refilled with
 * ellipses and circles every frame.
 */
export class ShapePool {
  private items: Phaser.GameObjects.Image[] = [];
  private used = 0;
  constructor(
    private scene: Phaser.Scene,
    private depth: number,
  ) {}
  begin() {
    this.used = 0;
  }
  put(
    shape: BakedShape,
    x: number,
    y: number,
    scaleX = 1,
    scaleY = scaleX,
    tint = 0xffffff,
    alpha = 1,
  ) {
    let image = this.items[this.used];
    // Scene transitions may destroy pooled objects behind the pool's back.
    if (!image || !image.scene) {
      image = this.scene.add.image(x, y, shape.key, shape.frame).setDepth(this.depth);
      this.items[this.used] = image;
    }
    this.used++;
    applyShape(image, shape, scaleX, scaleY);
    if (image.x !== x || image.y !== y) image.setPosition(x, y);
    if (image.tintTopLeft !== tint) image.setTint(tint);
    if (image.alpha !== alpha) image.setAlpha(alpha);
    if (!image.visible) image.setVisible(true);
    return image;
  }
  end() {
    for (let i = this.used; i < this.items.length; i++) {
      const image = this.items[i];
      if (image.scene && image.visible) image.setVisible(false);
    }
    // Let a spike (hundreds of flyers) shrink back once it is over.
    if (this.items.length > 64 && this.used < this.items.length / 4) {
      for (const image of this.items.splice(Math.max(64, this.used * 2))) image.destroy();
    }
  }
  /** Objects owned by the pool, so scene sweeps can leave them alone. */
  owns(object: unknown) {
    return this.items.includes(object as Phaser.GameObjects.Image);
  }
  clear() {
    for (const image of this.items) image.destroy();
    this.items = [];
    this.used = 0;
  }
}

const BAR_PALETTE_KEY = '__bar-palette';
const BAR_PALETTE_W = 16;
const BAR_PALETTE_H = 16;
const BAR_FILL_ROWS = 10;

interface BarPaletteState {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: Phaser.Textures.CanvasTexture;
  colors: Map<number, number>;
  nextCol: number;
}
const barPalettes = new WeakMap<Phaser.Textures.TextureManager, BarPaletteState>();

function ensureBarPalette(scene: Phaser.Scene): BarPaletteState | undefined {
  let state = barPalettes.get(scene.textures);
  if (state && scene.textures.exists(BAR_PALETTE_KEY)) return state;
  if (typeof document === 'undefined') return undefined;
  if (scene.textures.exists(BAR_PALETTE_KEY)) scene.textures.remove(BAR_PALETTE_KEY);
  const texture = scene.textures.createCanvas(BAR_PALETTE_KEY, BAR_PALETTE_W, BAR_PALETTE_H);
  if (!texture) return undefined;
  const canvas = texture.getSourceImage() as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  ctx.clearRect(0, 0, BAR_PALETTE_W, BAR_PALETTE_H);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, 1, 2);
  ctx.fillStyle = 'rgba(20,23,16,0.94)';
  ctx.fillRect(1, 0, 1, 2);
  ctx.fillStyle = 'rgba(45,43,34,0.96)';
  ctx.fillRect(2, 0, 1, 2);
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  texture.refresh();
  state = { canvas, ctx, texture, colors: new Map(), nextCol: 3 };
  barPalettes.set(scene.textures, state);
  return state;
}

function barColorColumn(palette: BarPaletteState, color: number): number {
  const existing = palette.colors.get(color);
  if (existing !== undefined) return existing;
  if (palette.nextCol >= BAR_PALETTE_W) return -1;
  const col = palette.nextCol++;
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  const { ctx } = palette;
  const hr = Math.round(r + (255 - r) * 0.42);
  const hg = Math.round(g + (255 - g) * 0.42);
  const hb = Math.round(b + (255 - b) * 0.42);
  ctx.fillStyle = `rgb(${hr},${hg},${hb})`;
  ctx.fillRect(col, 0, 1, 3);
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(col, 3, 1, 4);
  const sr = Math.round(r * 0.78);
  const sg = Math.round(g * 0.78);
  const sb = Math.round(b * 0.78);
  ctx.fillStyle = `rgb(${sr},${sg},${sb})`;
  ctx.fillRect(col, 7, 1, 3);
  palette.texture.refresh();
  palette.colors.set(color, col);
  return col;
}

type BatchedBarMesh = Phaser.GameObjects.Mesh2D & {
  nativePacked?: PackedNativeQuads;
  _renderSteps?: ((
    renderer: unknown,
    src: BatchedBarMesh,
    drawingContext: unknown,
    parentMatrix: unknown,
  ) => void)[];
};

/**
 * Single-Mesh2D health bar batcher routed straight into `BatchHandlerQuad`, replacing thousands
 * of per-frame Phaser `Graphics.fillRect` commands and shader switches with one zero-allocation
 * Float32Array quad stream per depth layer.
 */
export class BarBatcher {
  readonly mesh: BatchedBarMesh | undefined;
  private palette: BarPaletteState | undefined;
  private data = new Float32Array(256 * 4 * 16);
  private packed: PackedNativeQuads;
  private quads = 0;
  private fallbackVerts: number[] = [];
  private fallbackIndices: number[] = [];

  constructor(scene: Phaser.Scene, depth: number) {
    const renderer = scene.game?.renderer as Phaser.Renderer.WebGL.WebGLRenderer | undefined;
    const batcher = renderer ? nativeQuadTriangleBatcher(renderer) : undefined;
    const palette = batcher ? ensureBarPalette(scene) : undefined;
    this.packed = { data: this.data, count: 0, flipV: true };
    if (!batcher || !palette) return;
    this.palette = palette;
    const mesh = new Phaser.GameObjects.Mesh2D(
      scene,
      0,
      0,
      BAR_PALETTE_KEY,
      this.fallbackVerts,
      this.fallbackIndices,
      true,
    ) as BatchedBarMesh;
    mesh.setOrigin(0, 0).setRenderAsTriangles(true).setDepth(depth).setVisible(false);
    Object.assign(mesh.customRenderNodes, { BatchHandlerTriangles: batcher });
    mesh.nativePacked = this.packed;
    const packedRef = this.packed;
    const batcherRef = batcher as unknown as {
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
    mesh._renderSteps = [
      function renderBatchedBars(
        _renderer: unknown,
        src: BatchedBarMesh,
        drawingContext: unknown,
        parentMatrix: unknown,
      ) {
        if (packedRef.count === 0) return;
        const transformer =
          (src.customRenderNodes as { Transformer?: unknown }).Transformer ||
          (src.defaultRenderNodes as { Transformer?: unknown }).Transformer;
        batcherRef.batchTriangles(
          drawingContext,
          src,
          parentMatrix,
          transformer,
          src.vertices,
          src.indices,
          NATIVE_DEFAULT_RENDER_OPTIONS,
        );
      },
    ];
    scene.add.existing(mesh);
    this.mesh = mesh;
  }

  clear() {
    this.quads = 0;
    this.packed.count = 0;
    if (this.mesh?.visible) this.mesh.setVisible(false);
  }

  private ensure(extraQuads: number) {
    const need = (this.quads + extraQuads) * 16;
    if (need <= this.data.length) return;
    let cap = this.data.length;
    while (cap < need) cap *= 2;
    const next = new Float32Array(cap);
    next.set(this.data);
    this.data = next;
    this.packed.data = next;
  }

  private pushQuad(x0: number, y0: number, x1: number, y1: number, u: number, vTop: number, vBot: number) {
    const d = this.data;
    const o = this.quads * 16;
    // Sprite EBO [1, 0, 2, 1, 2, 3]: slots [BL, TL, BR, TR] -> Tri 1 (TL, BL, BR), Tri 2 (TL, BR, TR).
    d[o] = x0;
    d[o + 1] = y1;
    d[o + 2] = u;
    d[o + 3] = vBot;
    d[o + 4] = x0;
    d[o + 5] = y0;
    d[o + 6] = u;
    d[o + 7] = vTop;
    d[o + 8] = x1;
    d[o + 9] = y1;
    d[o + 10] = u;
    d[o + 11] = vBot;
    d[o + 12] = x1;
    d[o + 13] = y0;
    d[o + 14] = u;
    d[o + 15] = vTop;
    this.quads++;
  }

  add(x: number, y: number, w: number, p: number, color: number): boolean {
    if (!this.mesh || !this.palette) return false;
    const fw = Math.max(0, w * Math.max(0, Math.min(1, p)));
    let fillCol = -1;
    if (fw > 0) {
      fillCol = barColorColumn(this.palette, color);
      if (fillCol < 0) return false;
    }
    this.ensure(fw > 0 ? 4 : 3);
    const left = x - w * 0.5;
    const vSolid = 1 - 0.5 / BAR_PALETTE_H;
    this.pushQuad(left - 2, y - 1, left + w + 2, y + 9, 0.5 / BAR_PALETTE_W, vSolid, vSolid);
    this.pushQuad(left - 2, y - 2, left + w + 2, y + 7, 1.5 / BAR_PALETTE_W, vSolid, vSolid);
    this.pushQuad(left, y, left + w, y + 5, 2.5 / BAR_PALETTE_W, vSolid, vSolid);
    if (fw > 0) {
      this.pushQuad(
        left,
        y,
        left + fw,
        y + 5,
        (fillCol + 0.5) / BAR_PALETTE_W,
        1 - 0.01 / BAR_PALETTE_H,
        1 - (BAR_FILL_ROWS - 0.01) / BAR_PALETTE_H,
      );
    }
    this.packed.count = this.quads;
    if (!this.mesh.visible) this.mesh.setVisible(true);
    return true;
  }

  destroy() {
    this.mesh?.destroy();
  }
}
