import { useRef, useState, type RefObject } from 'react';
import { AmbientLight, CanvasTexture, DirectionalLight, Group, HalfFloatType, LinearFilter, Mesh, MeshPhysicalMaterial, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget, type BufferGeometry } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PMREMGenerator } from 'three';
import { useStage } from './stage.ts';

/** Ordered from empty to solid, and spelled with the letters of the name. */
const RAMP = ' .:-=+*oeahtTyrREWH#@';

function glyphs() {
  const size = 64, c = document.createElement('canvas');
  c.width = size * RAMP.length; c.height = size;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 ${size * 0.92}px ui-monospace, Menlo, Consolas, monospace`;
  [...RAMP].forEach((g, i) => x.fillText(g, size * (i + 0.5), size * 0.53));
  const t = new CanvasTexture(c);
  t.minFilter = LinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = false;
  return t;
}

/**
 * A dressed mannequin in real 3D. `state.current` runs from 0 to 2: cloth, then
 * characters, then fewer and fewer characters. The pointer brings the cloth back.
 */
export function Figure({ state }: { state: RefObject<{ fade: number; turn: number }> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useStage(canvas, (renderer, el, redraw) => {
    const scene = new Scene(), camera = new PerspectiveCamera(24, 1, 0.1, 20), figure = new Group();
    scene.add(figure, new AmbientLight('#dfffd0', 0.25));
    const room = new PMREMGenerator(renderer), env = room.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = env.texture; scene.environmentIntensity = 0.32;
    const key = new DirectionalLight('#ffffff', 2.5); key.position.set(-2.2, 2.4, 2.6);
    const rim = new DirectionalLight('#a9fe1c', 4.5); rim.position.set(2.4, 1.2, -2.2);
    const fill = new DirectionalLight('#8fb4ff', 0.5); fill.position.set(2, 0, 2);
    scene.add(key, rim, fill);
    const parts: { geometry: BufferGeometry; dispose(): void }[] = [];
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('/looks/hoodie.glb', (g) => {
      g.scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        // The exporter keeps names on the parent node.
        const part = o.parent?.name ?? '';
        const gloss = part.startsWith('body'), dark = part.startsWith('tip'), cord = part.startsWith('cord');
        o.material = new MeshPhysicalMaterial(gloss ? { color: '#060706', roughness: 0.12, clearcoat: 1 } : { color: dark ? '#111' : cord ? '#eef2e4' : '#7ccf00', roughness: 0.94, sheen: 0.35, sheenRoughness: 0.5 });
        parts.push({ geometry: o.geometry, dispose: () => { o.geometry.dispose(); (o.material as MeshPhysicalMaterial).dispose(); } });
      });
      figure.add(g.scene);
      redraw();
    });

    const target = new WebGLRenderTarget(2, 2, { samples: 4, type: HalfFloatType });
    const atlas = glyphs();
    const pass = new ShaderMaterial({
      transparent: true, depthTest: false,
      uniforms: { uScene: { value: target.texture }, uGlyphs: { value: atlas }, uSize: { value: new Vector2(1, 1) }, uCell: { value: 10 }, uFade: { value: 0 }, uTime: { value: 0 }, uPointer: { value: new Vector2(-9, -9) }, uLens: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D uScene, uGlyphs; uniform vec2 uSize, uPointer; uniform float uCell, uFade, uTime, uLens; varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        // The scene arrives as linear light. Roll off the highlights, then encode for the screen.
        vec4 look(vec2 at) { vec4 c = texture2D(uScene, at); float top = max(c.r, max(c.g, c.b)); c.rgb *= 1.0 / (1.0 + max(0.0, top - 0.55) * 0.75); return vec4(pow(max(c.rgb, 0.0), vec3(1.0 / 2.2)), c.a); }
        void main() {
          vec2 px = vUv * uSize, cell = floor(px / uCell), inside = fract(px / uCell);
          vec4 real = look(vUv), s = look((cell + 0.5) * uCell / uSize);
          float luma = clamp(pow(dot(s.rgb, vec3(0.299, 0.587, 0.114)), 1.25) * 1.15, 0.0, 1.0) * s.a;
          float h = hash(cell), flick = hash(cell + floor(uTime * (3.0 + h * 5.0)));
          luma = s.a > 0.5 ? max(luma + (flick - 0.5) * 0.10, 0.09) : 0.0;
          // Later on, cells go out one by one.
          float gone = smoothstep(1.0, 2.0, uFade);
          luma *= step(gone * 1.04, h + 0.02) * (1.0 - gone * 0.35);
          float n = ${RAMP.length.toFixed(1)}, g = floor(luma * (n - 0.01));
          float ink = texture2D(uGlyphs, vec2((g + clamp(inside.x, 0.02, 0.98)) / n, inside.y)).r;
          vec3 tone = mix(vec3(0.20, 0.34, 0.03), vec3(0.72, 1.0, 0.18), luma);
          tone = mix(tone, vec3(0.95, 1.0, 0.86), step(0.985, flick) * 0.9);
          vec4 text = vec4(tone * ink, ink * step(0.01, luma));
          // The change sweeps down the body, ragged by cell.
          float line = (1.0 - vUv.y) + (h - 0.5) * 0.22;
          float turned = smoothstep(line - 0.02, line + 0.02, uFade * 1.25 - 0.12);
          float lens = uLens * (1.0 - smoothstep(0.75, 1.0, length(px - uPointer) / (uSize.y * 0.15) + (h - 0.5) * 0.25));
          turned *= 1.0 - lens;
          vec4 c = mix(vec4(real.rgb, real.a), text, turned);
          float edge = (1.0 - abs(turned * 2.0 - 1.0)) * real.a * step(0.001, uFade);
          gl_FragColor = vec4(c.rgb + vec3(0.66, 1.0, 0.11) * edge * 0.8, c.a);
        }`,
    });
    const quad = new Scene(), flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1), plane = new PlaneGeometry(2, 2);
    quad.add(new Mesh(plane, pass));

    let mx = 0, lens = 0, over = false;
    const move = (e: PointerEvent) => {
      const b = el.getBoundingClientRect(), k = renderer.getPixelRatio();
      mx = (e.clientX - b.left) / b.width - 0.5;
      pass.uniforms.uPointer!.value.set((e.clientX - b.left) * k, (b.bottom - e.clientY) * k);
      over = e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom;
      redraw();
    };
    addEventListener('pointermove', move, { passive: true });
    let yaw = 0;
    return {
      resize(w, h) {
        const k = renderer.getPixelRatio();
        target.setSize(w * k, h * k);
        camera.aspect = w / h; camera.updateProjectionMatrix();
        pass.uniforms.uSize!.value.set(w * k, h * k);
        pass.uniforms.uCell!.value = Math.round((w < 700 ? 7 : 9) * k);
      },
      frame(time, dt) {
        const s = state.current;
        yaw += (mx * 0.7 - yaw) * Math.min(1, dt * 3);
        lens += ((over ? 1 : 0) - lens) * Math.min(1, dt * 6);
        figure.rotation.y = s.turn + yaw;
        camera.position.set(0, 1.44, 2.62); camera.lookAt(0, 1.33, 0);
        pass.uniforms.uFade!.value = s.fade; pass.uniforms.uTime!.value = time; pass.uniforms.uLens!.value = lens;
        renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera);
        renderer.setRenderTarget(null); renderer.render(quad, flat);
      },
      dispose() { removeEventListener('pointermove', move); parts.forEach((p) => p.dispose()); target.dispose(); atlas.dispose(); pass.dispose(); plane.dispose(); env.dispose(); room.dispose(); },
    };
  }, () => setFailed(true));

  return failed ? <img className="figure" src="/looks/hoodie.webp" alt="" /> : <canvas ref={canvas} className="figure" aria-hidden="true" />;
}
