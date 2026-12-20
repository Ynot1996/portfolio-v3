// Sky, clouds, light, fog and falling rain or snow, all following the weather.
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Sky } from "@react-three/drei";
import * as THREE from "three";
import { SKY_PROPS, SUN } from "./layout";
import { LOOKS, applySeason, fetchLive, useWeather } from "./weather";

export function Atmosphere() {
  const w = useWeather();
  const look = LOOKS[w.sky];
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);

  useEffect(() => fetchLive(), []);
  useEffect(() => {
    scene.fog = new THREE.FogExp2(look.fog, look.density);
    applySeason(w.season, look.snowCover);
    gl.shadowMap.needsUpdate = true;
  }, [scene, gl, look, w.season]);

  const sky = { ...SKY_PROPS, turbidity: look.turbidity, rayleigh: look.rayleigh };
  return (
    <>
      <Sky {...sky} />
      <Clouds cover={look.clouds} light={look.cloudLight} shade={look.cloudShade} />
      <Environment key={w.sky} resolution={256} frames={1} far={5000} environmentIntensity={look.env}>
        <Sky {...sky} />
        {/* a grey veil over the sky for the lighting when it is dull */}
        <mesh scale={2000}>
          <sphereGeometry args={[1, 24, 12]} />
          <meshBasicMaterial color={look.cloudLight} side={THREE.BackSide} transparent opacity={look.clouds * 0.85} />
        </mesh>
      </Environment>
      <Lights sun={look.sun} sunColor={look.sunColor} hemi={look.hemi} hemiSky={look.hemiSky} />
      {(w.sky === "rain" || w.sky === "snow") && <Fall snow={w.sky === "snow"} strength={w.strength} />}
    </>
  );
}

function Lights({ sun, sunColor, hemi, hemiSky }: { sun: number; sunColor: string; hemi: number; hemiSky: string }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    if (light.current) light.current.target = target;
  }, [target]);
  return (
    <>
      <primitive object={target} position={[14, 0, 0]} />
      <directionalLight
        ref={light}
        position={SUN.clone().multiplyScalar(200).add(new THREE.Vector3(14, 0, 0)).toArray()}
        color={sunColor}
        intensity={sun}
        castShadow
        shadow-mapSize={[3072, 3072]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.04}
        shadow-camera-left={-72}
        shadow-camera-right={72}
        shadow-camera-top={60}
        shadow-camera-bottom={-60}
        shadow-camera-near={10}
        shadow-camera-far={440}
      />
      <hemisphereLight args={[hemiSky, "#3a3530", hemi * 0.7]} />
    </>
  );
}

/** A dome of soft drifting cloud, from a few wisps to a full grey lid. */
function Clouds({ cover, light, shade }: { cover: number; light: string; shade: string }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.BackSide,
        uniforms: {
          uTime: { value: 0 },
          uCover: { value: cover },
          uLight: { value: new THREE.Color(light) },
          uShade: { value: new THREE.Color(shade) },
          uSun: { value: SUN.clone() },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = position;
            vec4 p = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime, uCover;
          uniform vec3 uLight, uShade, uSun;
          varying vec3 vDir;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
          }
          float fbm(vec2 p) {
            float v = 0.0, a = 0.5;
            for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
            return v;
          }
          void main() {
            vec3 d = normalize(vDir);
            if (d.y < -0.02) discard;
            vec2 uv = d.xz / (d.y + 0.12) * 0.9 + vec2(uTime * 0.004, uTime * 0.0015);
            float n = fbm(uv);
            float edge = 1.0 - uCover;
            float c = smoothstep(edge - 0.12, edge + 0.22, n + uCover * 0.25);
            c = max(c, smoothstep(0.75, 1.0, uCover) * 0.95);
            float shadeK = smoothstep(0.35, 0.95, fbm(uv * 1.7 + 4.0));
            vec3 col = mix(uLight, uShade, shadeK * 0.8 + uCover * 0.2);
            // silver lining toward the low sun
            float glow = pow(max(dot(d, normalize(uSun)), 0.0), 8.0);
            col += vec3(1.0, 0.8, 0.6) * glow * (1.0 - uCover) * 0.5;
            float horizon = smoothstep(-0.02, 0.18, d.y);
            gl_FragColor = vec4(col, c * horizon * 0.96);
          }`,
      }),
    [cover, light, shade],
  );
  useFrame((s) => {
    mat.uniforms.uTime.value = s.clock.elapsedTime;
  });
  return (
    <mesh scale={2600} material={mat} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[1, 48, 24]} />
    </mesh>
  );
}

/** The museum's outline, so nothing falls indoors. */
const ROOF = { x0: -16, x1: 64, z0: -22, z1: 20 };

/** Rain streaks or snowflakes in a box that travels with the camera. */
function Fall({ snow, strength }: { snow: boolean; strength: number }) {
  const camera = useThree((s) => s.camera);
  const count = Math.round((snow ? 9000 : 14000) * (0.35 + 0.65 * strength));
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < count * 4; i++) seeds[i] = Math.random();
    // each drop is a quad; corners come from the vertex index
    const corner = new Float32Array(count * 6 * 2);
    const seed = new Float32Array(count * 6 * 4);
    const quad = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]];
    for (let i = 0; i < count; i++)
      for (let k = 0; k < 6; k++) {
        corner.set(quad[k], (i * 6 + k) * 2);
        seed.set(seeds.subarray(i * 4, i * 4 + 4), (i * 6 + k) * 4);
      }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 6 * 3), 3));
    g.setAttribute("corner", new THREE.BufferAttribute(corner, 2));
    g.setAttribute("seed", new THREE.BufferAttribute(seed, 4));
    return g;
  }, [count]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uCam: { value: new THREE.Vector3() },
          uSnow: { value: snow ? 1 : 0 },
          uRoof: { value: new THREE.Vector4(ROOF.x0, ROOF.z0, ROOF.x1, ROOF.z1) },
        },
        vertexShader: /* glsl */ `
          attribute vec2 corner;
          attribute vec4 seed;
          uniform float uTime, uSnow;
          uniform vec3 uCam;
          uniform vec4 uRoof;
          varying float vA;
          varying vec2 vC;
          const vec3 BOX = vec3(36.0, 22.0, 36.0);
          void main() {
            float speed = mix(17.0, 1.3, uSnow) * (0.8 + 0.4 * seed.w);
            vec3 p = seed.xyz * BOX;
            p.y -= uTime * speed;
            if (uSnow > 0.5) {
              p.x += sin(uTime * 0.7 + seed.w * 30.0) * 0.8;
              p.z += cos(uTime * 0.5 + seed.x * 20.0) * 0.8;
            } else {
              p.x -= uTime * speed * 0.12;
            }
            // wrap into a box centred on the camera
            vec3 base = uCam - BOX * 0.5;
            p = base + mod(p - base, BOX);
            bool indoors = p.x > uRoof.x && p.x < uRoof.z && p.z > uRoof.y && p.z < uRoof.w && p.y < 15.0;
            vA = indoors ? 0.0 : 1.0;
            vC = corner;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            if (uSnow > 0.5) {
              mv.xy += (corner - vec2(0.0, 0.5)) * vec2(0.045, 0.09);
            } else {
              // a thin streak, stretched along the fall in view space
              vec3 fall = normalize((viewMatrix * vec4(-0.12, -1.0, 0.0, 0.0)).xyz);
              vec3 side = normalize(cross(fall, vec3(0.0, 0.0, 1.0)));
              mv.xyz += side * corner.x * 0.012 + fall * corner.y * 0.55;
            }
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uSnow;
          varying float vA;
          varying vec2 vC;
          void main() {
            if (vA < 0.5) discard;
            float a;
            if (uSnow > 0.5) {
              vec2 q = vec2(vC.x, vC.y * 2.0 - 1.0);
              a = smoothstep(1.0, 0.2, length(q)) * 0.9;
              gl_FragColor = vec4(vec3(0.96, 0.97, 1.0), a);
            } else {
              a = (1.0 - abs(vC.x)) * 0.28;
              gl_FragColor = vec4(vec3(0.82, 0.86, 0.9), a);
            }
          }`,
      }),
    [snow],
  );
  useFrame((s) => {
    mat.uniforms.uTime.value = s.clock.elapsedTime;
    mat.uniforms.uCam.value.copy(camera.position);
  });
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={3} />;
}
