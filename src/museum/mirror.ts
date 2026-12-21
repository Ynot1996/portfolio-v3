// A still, dark pool that really reflects the museum. Only things on the
// MIRRORED layer are drawn in it (the buildings, sky, nearby trees), and only
// while the visitor is outside and near enough to see it.
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { tour } from "./store";

export const MIRRORED = 1;

/** Put an object and everything in it on the mirrored layer. */
export const mirrored = <T extends THREE.Object3D>(o: T) => {
  o.traverse((c) => c.layers.enable(MIRRORED));
  return o;
};

const shader = {
  name: "PoolShader",
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vec3 toEye = normalize(cameraPosition - vWorld);
      // the faintest breath of wind
      vec2 p = vWorld.xz;
      vec2 wind = vec2(
        sin(p.x * 2.1 + p.y * 1.3 + uTime * 0.7) + 0.6 * sin(p.y * 5.3 - p.x * 1.7 + uTime * 1.1),
        sin(p.y * 2.7 - p.x * 0.9 + uTime * 0.6) + 0.6 * sin(p.x * 4.7 + p.y * 2.9 - uTime * 0.9));
      vec4 at = vUv;
      at.xy += wind * 0.0011 * vUv.w;
      vec3 mirror = texture2DProj(tDiffuse, at).rgb;
      float fresnel = 0.32 + 0.6 * pow(1.0 - max(toEye.y, 0.0), 3.0);
      gl_FragColor = vec4(mix(color, mirror, fresnel), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function mirrorPool(w: number, d: number) {
  const m = new Reflector(new THREE.PlaneGeometry(w, d), {
    color: new THREE.Color("#0c1416"),
    textureWidth: tour.lite ? 512 : 1024,
    textureHeight: tour.lite ? 256 : 512,
    clipBias: 0.002,
    multisample: tour.lite ? 0 : 2,
    shader,
  });
  (m as unknown as { camera: THREE.Camera }).camera.layers.set(MIRRORED);
  const mat = m.material as THREE.ShaderMaterial;
  const draw = m.onBeforeRender;
  let lit = false;
  m.onBeforeRender = (renderer, scene, camera, ...rest) => {
    if (!camera.layers.isEnabled(0)) return;
    if (camera.position.z < 13 || camera.position.y > 60) return;
    if (!lit) {
      // every lamp must light the reflection too, or materials would be rebuilt for it
      scene.traverse((o) => (o as THREE.Light).isLight && o.layers.enable(MIRRORED));
      lit = scene.getObjectByProperty("isSpotLight", true) !== undefined;
    }
    mat.uniforms.uTime.value = performance.now() / 1000;
    draw.call(m, renderer, scene, camera, ...rest);
  };
  return m;
}
