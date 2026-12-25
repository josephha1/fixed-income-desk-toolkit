"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { animateWhileVisible, useMotion } from "@/lib/motion";
import { yieldsAt, type Travel } from "@/lib/travel";
import type { Week } from "@/lib/types";

// Only maturities published through the whole period, so the surface has no holes.
const TENORS = ["3M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "20Y", "30Y"];
const WIDTH = 5, DEPTH = 11, HEIGHT = 2.6, TOP_YIELD = 6;
const COLORS = ["#0f4a34", "#2b7557", "#6fae92", "#b4d98a", "#dff58c"].map((c) => new THREE.Color(c));
const IDLE_SECONDS = 20; // after this the surface stops moving and stops using power

// Named camera places: [angle around, angle down from the top, distance]
const VIEWS = { "From the side": [1.186, 1.164, 10.3], "From above": [Math.PI / 2, 0.12, 9.87], "Along time": [0.5, 0.95, 14] } as const;
type View = readonly [number, number, number];
const TURN = 0.5; // how far one press of a button turns it, in radians. About 29 degrees

function colorFor(yieldPct: number) {
  const position = Math.min(0.999, Math.max(0, yieldPct / TOP_YIELD)) * (COLORS.length - 1);
  const i = Math.floor(position);
  return COLORS[i].clone().lerp(COLORS[i + 1], position - i);
}

function label(text: string, font: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 96;
  const pen = canvas.getContext("2d")!;
  pen.font = `500 46px ${font || "monospace"}`;
  pen.fillStyle = "#a9c6b6";
  pen.textAlign = "center"; pen.textBaseline = "middle";
  pen.fillText(text, 128, 48);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false }));
  sprite.scale.set(0.9, 0.34, 1);
  return sprite;
}

/** Paint with engraved contour lines at every half point of yield. The lines stay put. A band of light runs along them. */
function engraved(clock: { value: number }) {
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62 });
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 place;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nplace = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 place;\nuniform float clock;")
      .replace("#include <emissivemap_fragment>", `
        float level = place.y / ${(HEIGHT / TOP_YIELD).toFixed(5)} * 2.0; // half points
        float nearest = floor(level + 0.5), blur = max(fwidth(level), 0.0001);
        float thick = mod(nearest, 2.0) < 0.5 ? 1.0 : 0.45;
        float gap = abs(level - nearest);
        float line = 1.0 - smoothstep(thick, thick + 0.9, gap / blur);
        line *= 1.0 - smoothstep(0.05, 0.1, gap); // on flat ground, colour only yields within a few basis points of the line
        line *= step(0.5, nearest); // zero is the floor, not a contour
        line *= 1.0 - smoothstep(0.25, 0.6, blur); // drop lines that are too close together to read
        float light = smoothstep(0.55, 1.0, sin(place.z * 1.5 + clock * 0.9 + nearest * 1.3));
        vec3 thread = mix(vec3(0.3, 0.55, 0.4), vec3(0.002, 0.03, 0.015), smoothstep(4.0, 6.5, level));
        diffuseColor.rgb = mix(diffuseColor.rgb, thread, line * 0.8);
        totalEmissiveRadiance += vec3(0.30, 0.42, 0.28) * line * light;`);
  };
  return paint;
}

export default function YieldSurface({ weeks, travel }: { weeks: Week[]; travel: Travel }) {
  const box = useRef<HTMLDivElement>(null);
  const look = useRef<(view: View) => void>(undefined);
  const turn = useRef<(around: number) => void>(undefined);
  const [failed, setFailed] = useState(false);
  const moving = useMotion();
  const mayMove = useRef(moving), motionChanged = useRef<() => void>(undefined);

  useEffect(() => {
    const holder = box.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    holder.appendChild(renderer.domElement);

    const scene = new THREE.Scene(), model = new THREE.Group();
    scene.add(model);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.45, 0);
    controls.enableZoom = false; // leaves the mouse wheel free to scroll the page
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.dampingFactor = 0.045; // the shape keeps turning for a moment after you let go
    renderer.domElement.style.touchAction = "pan-y pinch-zoom"; // a finger moving up or down still scrolls the page, and two fingers zoom it
    const aim = ([around, down, far]: View) => {
      camera.position.setFromSphericalCoords(far, down, around).add(controls.target);
      controls.update();
    };
    aim(VIEWS["From the side"]);

    const solid = weeks.filter((w) => TENORS.every((t) => w.yields[t] != null));
    const first = Date.parse(solid[0].date), last = Date.parse(solid[solid.length - 1].date);
    const px = (t: number) => (t / (TENORS.length - 1) - 0.5) * WIDTH;
    const py = (v: number) => (v / TOP_YIELD) * HEIGHT;
    // Time runs from left (oldest) to right (newest) in the starting view
    const pz = (iso: string) => (0.5 - (Date.parse(iso) - first) / (last - first)) * DEPTH;

    const positions: number[] = [], colors: number[] = [], faces: number[] = [];
    solid.forEach((week, row) => {
      TENORS.forEach((tenor, col) => {
        const value = week.yields[tenor]!;
        positions.push(px(col), py(value), pz(week.date));
        colors.push(...colorFor(value).toArray());
        if (row > 0 && col > 0) {
          const d = row * TENORS.length + col, c = d - 1, b = d - TENORS.length, a = b - 1;
          faces.push(a, c, b, b, c, d);
        }
      });
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    const clock = { value: 0 };
    model.add(new THREE.Mesh(geometry, engraved(clock)));
    scene.add(new THREE.HemisphereLight("#ffffff", "#0f3d2b", 2));
    const sun = new THREE.DirectionalLight("#ffffff", 2);
    sun.position.set(6, 8, 3);
    scene.add(sun);

    // Floor grid and labels
    const font = getComputedStyle(holder).getPropertyValue("--jetbrains");
    const grid: THREE.Vector3[] = [];
    const lastYear = Number(solid[solid.length - 1].date.slice(0, 4));
    for (let year = 2007; year <= lastYear; year++) {
      const z = pz(`${year}-01-01`);
      grid.push(new THREE.Vector3(-WIDTH / 2, 0, z), new THREE.Vector3(WIDTH / 2, 0, z));
      if ((lastYear - year) % 4 === 0) {
        const s = label(String(year), font); s.position.set(WIDTH / 2 + 0.6, 0, z); model.add(s);
      }
    }
    TENORS.forEach((tenor, i) => {
      grid.push(new THREE.Vector3(px(i), 0, -DEPTH / 2), new THREE.Vector3(px(i), 0, DEPTH / 2));
      if (["3M", "2Y", "5Y", "10Y", "30Y"].includes(tenor)) {
        const s = label(tenor, font); s.position.set(px(i), 0, DEPTH / 2 + 0.5); model.add(s);
      }
    });
    [2, 4, 6].forEach((v) => {
      grid.push(new THREE.Vector3(-WIDTH / 2, py(v), -DEPTH / 2), new THREE.Vector3(WIDTH / 2, py(v), -DEPTH / 2));
      grid.push(new THREE.Vector3(-WIDTH / 2, py(v), -DEPTH / 2), new THREE.Vector3(-WIDTH / 2, py(v), DEPTH / 2));
      const s = label(`${v}%`, font); s.position.set(-WIDTH / 2, py(v), DEPTH / 2 + 0.4); model.add(s);
    });
    model.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(grid), new THREE.LineBasicMaterial({ color: "#1d5a43" }),
    ));

    // The lime line marks the picked week. It is a thin four-sided rod whose corners are moved, never rebuilt.
    const THICK = 0.055, CORNERS = [[THICK, 0], [0, THICK], [-THICK, 0], [0, -THICK]];
    const rod = new THREE.BufferGeometry(), corners = new Float32Array(TENORS.length * 4 * 3), sides: number[] = [];
    for (let t = 1; t < TENORS.length; t++) for (let c = 0; c < 4; c++) {
      const a = (t - 1) * 4 + c, b = (t - 1) * 4 + ((c + 1) % 4);
      sides.push(a, b, a + 4, b, b + 4, a + 4);
    }
    rod.setAttribute("position", new THREE.BufferAttribute(corners, 3));
    rod.setIndex(sides);
    const ridge = new THREE.Mesh(rod, new THREE.MeshBasicMaterial({ color: "#b7e32e", side: THREE.DoubleSide }));
    // The same rod, swollen and seen from the inside, gives the line a dark edge so it stands out from the surface
    const edge = new THREE.Mesh(rod, new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: "attribute vec3 out_; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + out_, 1.0); }",
      fragmentShader: "void main() { gl_FragColor = vec4(0.024, 0.161, 0.110, 1.0); }",
    }));
    rod.setAttribute("out_", new THREE.Float32BufferAttribute(
      TENORS.flatMap(() => CORNERS.flatMap(([up, along]) => [0, up * 0.75, along * 0.75])), 3));
    // Two posts join the ends of the line to the floor
    const posts = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#b7e32e" }));
    posts.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
    for (const part of [ridge, edge, posts]) { part.frustumCulled = false; model.add(part); }

    // Drawing happens only when something changed, and never while the surface is off screen
    let goal: View | null = null, touched = false, inView = false, dirty = true, busyUntil = 0, time = 0, wait = 0;
    let stop: (() => void) | null = null;
    const seconds = () => performance.now() / 1000; // real time, so a slow computer also stops after 20 seconds
    const render = () => { dirty = false; renderer.render(scene, camera); };

    function frame(dt: number) {
      time += dt; wait += dt;
      if (goal) {
        const k = 1 - Math.exp(-dt / 0.22), around = controls.getAzimuthalAngle(), down = controls.getPolarAngle(), far = controls.getDistance();
        const left = Math.atan2(Math.sin(goal[0] - around), Math.cos(goal[0] - around)); // the short way round
        model.rotation.y *= 1 - k;
        if (Math.abs(left) + Math.abs(goal[1] - down) < 0.002) { aim(goal); goal = null; } else aim([around + left * k, down + (goal[1] - down) * k, far + (goal[2] - far) * k]);
        dirty = true;
      }
      controls.update(); // carries on the turn after a drag, and marks the picture as changed
      const left = busyUntil - seconds(), idle = left > 0;
      if (idle && wait > 1 / 30) { // 30 frames a second is plenty for a slow sway
        wait = 0;
        const calm = Math.min(1, left / 3); // eases to a stop
        clock.value += (1 / 30) * calm;
        if (!touched) model.rotation.y += Math.cos(time * 0.45) * 0.0014 * calm;
        dirty = true;
      }
      if (dirty) { render(); settled = 0; } else if (++settled > 30 && !idle) sleep();
    }
    let settled = 0;
    function sleep() { const end = stop; stop = null; if (end) queueMicrotask(end); }
    /** Start the frame loop if it is needed. With motion off there is no loop: each change is drawn once. */
    function wake(extra = 0) {
      if (!inView) return;
      if (!mayMove.current) { if (dirty) render(); return; }
      busyUntil = Math.max(busyUntil, seconds() + extra);
      settled = 0;
      stop ??= animateWhileVisible(holder, frame);
    }

    motionChanged.current = () => {
      controls.enableDamping = mayMove.current;
      if (!mayMove.current) { sleep(); model.rotation.y = 0; goal = null; }
      dirty = true; wake(IDLE_SECONDS);
    };
    const go = (view: View) => {
      touched = true;
      if (mayMove.current) goal = view; else { model.rotation.y = 0; aim(view); dirty = true; }
      wake();
    };
    look.current = go;
    turn.current = (around) => {
      const from: View = goal ?? [controls.getAzimuthalAngle(), controls.getPolarAngle(), controls.getDistance()];
      go([from[0] + around, from[1], from[2]]);
    };
    controls.addEventListener("change", () => { dirty = true; wake(); });
    controls.addEventListener("start", () => { touched = true; goal = null; wake(6); });

    const unwatch = travel.watch((at) => {
      const i = Math.floor(at), next = weeks[Math.min(weeks.length - 1, i + 1)];
      const z = pz(weeks[i].date) + (pz(next.date) - pz(weeks[i].date)) * (at - i);
      // Early in 2006 there was no 30-year, so the line ends at the 20-year
      let end = 0;
      yieldsAt(weeks, at, TENORS).forEach((v, t) => {
        if (v != null) end = t;
        const from = v == null ? end : t, height = v == null ? corners[end * 12 + 1] - THICK : py(v) + 0.03;
        CORNERS.forEach(([up, along], c) => corners.set([px(from), height + up, z + along], (t * 4 + c) * 3));
      });
      rod.attributes.position.needsUpdate = true;
      const foot = posts.geometry.attributes.position as THREE.BufferAttribute;
      [0, end].forEach((t, n) => {
        foot.setXYZ(n * 2, px(t), 0, z); foot.setXYZ(n * 2 + 1, px(t), corners[t * 12 + 1] - THICK, z);
      });
      foot.needsUpdate = true;
      dirty = true; wake();
    });

    const sizes = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = holder;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      // Keep the same width in view on every screen shape. A phone gets a closer look and larger labels.
      const phone = w < 560, halfWidth = ((phone ? 40 : 42) * Math.PI) / 180;
      camera.fov = Math.min(86, (360 / Math.PI) * Math.atan(Math.tan(halfWidth) / camera.aspect));
      model.traverse((item) => { if (item instanceof THREE.Sprite) item.scale.set(0.9, 0.34, 1).multiplyScalar(phone ? 1.7 : 1); });
      camera.updateProjectionMatrix();
      render();
    });
    sizes.observe(holder);
    const sight = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) wake(IDLE_SECONDS); else sleep();
    });
    sight.observe(holder);
    motionChanged.current();

    return () => {
      look.current = turn.current = motionChanged.current = undefined;
      unwatch(); sleep(); sizes.disconnect(); sight.disconnect();
      controls.dispose();
      scene.traverse((item) => {
        if (item instanceof THREE.Mesh || item instanceof THREE.LineSegments) { item.geometry.dispose(); item.material.dispose(); }
        if (item instanceof THREE.Sprite) { item.material.map?.dispose(); item.material.dispose(); }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [weeks, travel]);

  useEffect(() => { mayMove.current = moving; motionChanged.current?.(); }, [moving]);

  if (failed) return <p className="lead">This browser cannot show 3D graphics. The charts above have the same data.</p>;
  return (
    <>
      <div
        className="surface" ref={box} role="img" tabIndex={0}
        aria-label="3D surface of Treasury yields by maturity and week since 2006. The charts above show the same data. Use the left and right arrow keys to turn it."
        onKeyDown={(e) => {
          const step = e.key === "ArrowLeft" ? -0.2 : e.key === "ArrowRight" ? 0.2 : 0;
          if (!step) return; // up and down still scroll the page
          e.preventDefault();
          turn.current?.(step);
        }}
      />
      <div className="moments">
        <button className="btn" onClick={() => turn.current?.(-TURN)}>Turn left</button>
        <button className="btn" onClick={() => turn.current?.(TURN)}>Turn right</button>
        {Object.entries(VIEWS).map(([name, view]) => <button key={name} className="btn" onClick={() => look.current?.(view)}>{name}</button>)}
      </div>
    </>
  );
}
