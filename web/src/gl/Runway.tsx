import { PRODUCTS } from '#shared';
import { useRef, useState } from 'react';
import { BufferAttribute, BufferGeometry, Group, LinearFilter, Mesh, PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial, TextureLoader, Vector2 } from 'three';
import { useStage } from './stage.ts';

const LOOKS = PRODUCTS.map((p) => p.sku);
const RADIUS = 4, BACK = 1.55, STEP = 0.335, HEIGHT = 1.72, WIDTH = RADIUS * STEP * 0.93;

const VERTEX = /* glsl */ `
  uniform float uAngle, uVelocity;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    // Wrap the flat plane onto the inside of a cylinder. Speed makes it lean.
    float a = uAngle + position.x / ${RADIUS.toFixed(1)} + position.y * uVelocity * 0.05;
    vec3 p = vec3(sin(a) * ${RADIUS.toFixed(1)}, position.y * (1.0 + abs(uVelocity) * 0.04), -cos(a) * ${RADIUS.toFixed(1)});
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const FRAGMENT = /* glsl */ `
  uniform sampler2D uMap; uniform vec2 uResolution; uniform float uVelocity, uPixel, uReady;
  varying vec2 vUv;
  float rounded(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec2 size = vec2(${WIDTH.toFixed(3)}, ${HEIGHT.toFixed(3)});
    float d = rounded((vUv - 0.5) * size, size * 0.5, 0.085);
    float edge = fwidth(d);
    float alpha = 1.0 - smoothstep(-edge, edge, d);
    if (alpha < 0.01) discard;
    float split = clamp(uVelocity, -1.0, 1.0) * 0.012;
    vec3 c = vec3(texture2D(uMap, vUv + vec2(split, 0.0)).r, texture2D(uMap, vUv).g, texture2D(uMap, vUv - vec2(split, 0.0)).b);
    float luma = dot(c, vec3(0.299, 0.587, 0.114));
    float x = gl_FragCoord.x / uResolution.x - 0.5;
    // Before the scan: a grey print with a cutting grid over it.
    vec2 cell = mod(gl_FragCoord.xy, 5.0 * uPixel);
    float grid = (cell.x < uPixel || cell.y < uPixel) ? 0.74 : 1.0;
    vec3 before = vec3(pow(luma, 0.92) * 0.94) * grid;
    vec3 col = mix(before, c, smoothstep(-0.006, 0.006, x));
    // Under the scan: everything turns to light.
    float glow = exp(-abs(x) * 10.0);
    col = mix(col, (luma * 0.85 + 0.10) * vec3(0.50, 0.78, 0.20), glow * 0.86);
    col += exp(-abs(x) * 60.0) * vec3(0.50, 0.85, 0.15) * 0.5;
    gl_FragColor = vec4(col, alpha * uReady);
  }`;

/** A curved wall of looks, seen from inside. Scrolling spins it, dragging throws it. */
export function Runway({ velocity }: { velocity: () => number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useStage(canvas, (renderer, el, redraw) => {
    const scene = new Scene(), wall = new Group(), camera = new PerspectiveCamera(40, 1, 0.1, 30);
    scene.add(wall);
    const resolution = new Vector2(1, 1), shared = { uVelocity: { value: 0 }, uPixel: { value: 1 }, uResolution: { value: resolution } };
    const loader = new TextureLoader(), plane = new PlaneGeometry(WIDTH, HEIGHT, 24, 12);
    const count = 16;
    const textures = LOOKS.map((sku) => loader.load(`/looks/${sku}.webp`, (t) => { t.minFilter = LinearFilter; t.generateMipmaps = false; renderer.initTexture(t); ready(sku); }));
    const panels = Array.from({ length: count }, (_, i) => {
      const look = i % LOOKS.length;
      const m = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, uniforms: { ...shared, uMap: { value: textures[look] }, uAngle: { value: 0 }, uReady: { value: 0 } } });
      const mesh = new Mesh(plane, m);
      mesh.frustumCulled = false;
      wall.add(mesh);
      return { m, sku: LOOKS[look]!, i };
    });
    const ready = (sku: string) => { for (const p of panels) if (p.sku === sku) p.m.uniforms.uReady!.value = 1; redraw(); };

    // Dust in the beam.
    const dust = new BufferGeometry(), n = 90, at = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) at.set([(Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 3, -1.4 - Math.random() * 2.2], i * 3);
    dust.setAttribute('position', new BufferAttribute(at, 3));
    const dustMaterial = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uPixel: shared.uPixel },
      vertexShader: `uniform float uTime, uPixel; varying float vA; void main(){ vec3 p = position; p.y = mod(p.y + 1.5 + uTime * (0.03 + fract(p.x * 7.3) * 0.05), 3.0) - 1.5; p.x += sin(uTime * 0.4 + p.z * 9.0) * 0.05; vA = 0.25 + 0.6 * fract(p.z * 13.7); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = uPixel * 5.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(0.78, 1.0, 0.45, vA * smoothstep(0.5, 0.1, d)); }`,
    });
    scene.add(new Points(dust, dustMaterial));

    let offset = 0.5, push = 0, lean = 0, mx = 0, my = 0, cx = 0, cy = 0, drag: { x: number; t: number } | null = null;
    const radians = (px: number) => (px / el.clientWidth) * 2.1;
    const down = (e: PointerEvent) => { drag = { x: e.clientX, t: e.timeStamp }; push = 0; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      mx = (e.clientX - b.left) / b.width - 0.5; my = (e.clientY - b.top) / b.height - 0.5;
      if (!drag) return;
      const d = radians(e.clientX - drag.x);
      offset += d; push = (d / Math.max(8, e.timeStamp - drag.t)) * 1000; drag = { x: e.clientX, t: e.timeStamp };
      redraw();
    };
    const up = () => { drag = null; };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);

    return {
      resize(w, h) {
        camera.aspect = w / h;
        // Keep the wall's height steady and let narrow screens see fewer looks.
        camera.fov = w / h > 1.5 ? 37 : 42;
        camera.updateProjectionMatrix();
        renderer.getDrawingBufferSize(resolution);
        shared.uPixel.value = renderer.getPixelRatio();
      },
      frame(time, dt) {
        const v = velocity();
        push *= Math.exp(-dt * 2.2);
        if (!drag) offset += (0.055 + Math.abs(v) * 0.018) * dt + push * dt;
        lean += (Math.max(-1.6, Math.min(1.6, v * 0.03 + push * 0.5)) - lean) * Math.min(1, dt * 6);
        shared.uVelocity.value = lean;
        const turn = count * STEP;
        for (const p of panels) p.m.uniforms.uAngle!.value = ((((p.i * STEP + offset) % turn) + turn) % turn) - turn / 2;
        cx += (mx - cx) * Math.min(1, dt * 3); cy += (my - cy) * Math.min(1, dt * 3);
        camera.position.set(cx * 0.5, -cy * 0.28, BACK);
        camera.lookAt(0, 0, -RADIUS);
        dustMaterial.uniforms.uTime!.value = time;
        renderer.render(scene, camera);
      },
      dispose() {
        textures.forEach((t) => t.dispose()); panels.forEach((p) => p.m.dispose()); plane.dispose(); dust.dispose(); dustMaterial.dispose();
        el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      },
    };
  }, () => setFailed(true));

  return (
    <div className="runway" role="img" aria-label="A curved wall of outfits on faceless mannequins. They turn from grey prints into colour as they pass a line of green light.">
      {failed ? <div className="runway__flat">{LOOKS.slice(0, 5).map((s) => <img key={s} src={`/looks/${s}.webp`} alt="" />)}</div> : <canvas ref={canvas} />}
      <i className="runway__beam" aria-hidden="true" />
    </div>
  );
}
