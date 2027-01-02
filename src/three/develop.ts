// The picture of a scene that stands still. Like a photograph it develops: many pictures are laid
// over each other, each with the light coming from another part of the window or the room and the
// eye at another point of the lens. That gives soft shadows, dark corners and a blurred wall.
// While something moves, the plain picture is shown.
import * as THREE from 'three';

const COUNT = 128;
/** Half the width of the window the sun comes through. */
const PANE = 3.4;

function halton(i: number, base: number): number {
  let f = 1, r = 0;
  for (let n = i; n > 0; n = Math.floor(n / base)) { f /= base; r += f * (n % base); }
  return r;
}

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class Develop {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly cam: THREE.PerspectiveCamera;
  private readonly sun: THREE.DirectionalLight;
  private readonly live = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
  private readonly shot = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  private readonly sum = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false });
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly add = new THREE.ShaderMaterial({
    uniforms: { map: { value: this.shot.texture } }, vertexShader, depthTest: false, depthWrite: false, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    // One glint must not leave a spot that takes a hundred pictures to fade.
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = vec4(min(texture2D(map, vUv).rgb, vec3(8.0)), 1.0); }',
  });
  private readonly print = new THREE.ShaderMaterial({
    uniforms: { live: { value: this.live.texture }, sum: { value: this.sum.texture }, count: { value: 1 }, k: { value: 0 },
      depth: { value: this.live.depthTexture }, near: { value: 0.1 }, far: { value: 80 }, focus: { value: 14 }, blur: { value: 0 }, aspect: { value: 1 } },
    vertexShader, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D live, sum, depth; uniform float count, k, near, far, focus, blur, aspect; varying vec2 vUv;
      // How wide a point is blurred, as a share of the height.
      float wide(vec2 at) {
        float z = near * far / (far - texture2D(depth, at).r * (far - near));
        return min(0.016, blur * abs(1.0 / focus - 1.0 / z));
      }
      vec3 moving() {
        vec3 c = texture2D(live, vUv).rgb;
        if (blur <= 0.0) return c;
        float r = wide(vUv), all = 1.0;
        if (r < 0.0012) return c;
        float turn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 0.8;
        for (int i = 1; i <= 20; i++) {
          float d = sqrt(float(i) / 20.0) * r, a = float(i) * 2.39996 + turn;
          vec2 at = vUv + vec2(cos(a) / aspect, sin(a)) * d;
          // What is sharp does not run into what is blurred behind it.
          float w = smoothstep(0.3, 0.8, wide(at) / d);
          c += min(texture2D(live, at).rgb, vec3(3.0)) * w; all += w;
        }
        return c / all;
      }
      void main() {
        vec3 c = mix(moving(), texture2D(sum, vUv).rgb / count, k);
        vec2 off = vUv - vec2(0.45, 0.45);
        gl_FragColor = vec4(c * (1.0 - 0.55 * dot(off, off)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor.rgb += (n - 0.5) * 0.014;
      }`,
  });
  /** Blur the picture while it moves too. */
  soft = false;
  private n = 0;
  private slow = 0;
  private readonly able: boolean;
  private readonly rest: { at: THREE.Vector3; power: number; color: THREE.Color; room: number };
  /** How far from the eye everything is sharp. */
  focus = 14;
  /** Half the width of the lens: the wider, the more is blurred in front of the focus and behind it. */
  lens = 0.23;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, sun: THREE.DirectionalLight) {
    this.renderer = renderer; this.scene = scene; this.cam = cam; this.sun = sun;
    this.quad.frustumCulled = false;
    this.able = renderer.extensions.has('EXT_color_buffer_float') && renderer.extensions.has('EXT_float_blend');
    this.rest = { at: sun.position.clone(), power: sun.intensity, color: sun.color.clone(), room: scene.environmentIntensity };
  }
  resize(): void {
    const { x, y } = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.live.setSize(x, y); this.shot.setSize(x, y); this.sum.setSize(x, y);
    this.n = 0;
  }
  dispose(): void { this.live.depthTexture?.dispose(); [this.live, this.shot, this.sum, this.add, this.print, this.quad.geometry].forEach(d => d.dispose()); }

  private blit(m: THREE.Material, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    const auto = this.renderer.autoClear;
    this.renderer.autoClear = false;
    this.renderer.render(this.quad, this.flat);
    this.renderer.autoClear = auto;
  }
  /** The plain picture, for a scene that moves. */
  draw(): void {
    this.n = 0;
    this.renderer.setRenderTarget(this.live);
    this.renderer.render(this.scene, this.cam);
    const u = this.print.uniforms;
    u.k.value = 0;
    u.focus.value = this.focus;
    u.aspect.value = this.live.width / this.live.height;
    u.blur.value = this.soft ? (this.lens * this.cam.projectionMatrix.elements[5]) / 2 : 0;
    this.blit(this.print, null);
  }
  get done(): boolean { return !this.able || this.slow > 4 || this.n >= COUNT; }

  /** Add one more picture. `gap` is how long the last one took; a computer that is too slow is left alone. */
  more(gap: number): void {
    if (this.done) return;
    if (this.n > 2) this.slow = gap > 0.07 && !(window as { patient?: boolean }).patient ? this.slow + 1 : 0;
    const { renderer, cam, sun, rest, scene } = this;
    if (this.n === 0) { renderer.setRenderTarget(this.sum); renderer.setClearColor(0, 0); renderer.clear(); }
    const i = this.n + 1, a = halton(i, 2), b = halton(i, 3);

    // Every second picture is lit by the window, the others by the rest of the room.
    const window_ = i % 2 === 0;
    if (window_) {
      sun.position.copy(rest.at).add(new THREE.Vector3((halton(i / 2, 2) - 0.5) * PANE * 1.4, (halton(i / 2, 3) - 0.5) * PANE * 2, (halton(i / 2, 5) - 0.5) * PANE * 2));
      sun.intensity = rest.power * 2;
      sun.color.copy(rest.color);
    } else {
      const u = halton((i + 1) / 2, 2), v = halton((i + 1) / 2, 3) * Math.PI * 2, r = Math.sqrt(u);
      // Round the clock from above, more of it from the front: the wall is behind.
      const d = new THREE.Vector3(Math.cos(v) * r - 0.25, Math.sqrt(1 - u) + 0.1, Math.sin(v) * r + 0.65).normalize();
      sun.position.copy(sun.target.position).addScaledVector(d, 14);
      sun.intensity = 2 * 1.45;
      sun.color.set('#fff6ea');
    }
    scene.environmentIntensity = rest.room * 0.62;
    renderer.shadowMap.needsUpdate = true;

    // The eye moves over the lens while the picture stays put at the focus.
    const at = cam.position.clone(), p = cam.projectionMatrix.clone();
    const r = Math.sqrt(halton(i, 5)) * this.lens, t = halton(i, 7) * Math.PI * 2, dx = Math.cos(t) * r, dy = Math.sin(t) * r;
    cam.position.add(new THREE.Vector3(dx, dy, 0).applyQuaternion(cam.quaternion));
    const e = cam.projectionMatrix.elements;
    e[8] += -e[0] * dx / this.focus + (a - 0.5) * 2 / this.shot.width;
    e[9] += -e[5] * dy / this.focus + (b - 0.5) * 2 / this.shot.height;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    renderer.setRenderTarget(this.shot);
    renderer.render(scene, cam);
    cam.position.copy(at);
    cam.projectionMatrix.copy(p);
    cam.projectionMatrixInverse.copy(p).invert();
    cam.updateMatrixWorld();
    sun.position.copy(rest.at); sun.intensity = rest.power; sun.color.copy(rest.color);
    scene.environmentIntensity = rest.room;

    this.blit(this.add, this.sum);
    this.n++;
    const k = Math.max(0, Math.min(1, (this.n - 12) / 36));
    this.print.uniforms.count.value = this.n;
    this.print.uniforms.k.value = k * k * (3 - 2 * k);
    if (this.n > 12) this.blit(this.print, null);
  }
}
