"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Week } from "@/lib/types";

// Only maturities published through the whole period, so the surface has no holes.
const TENORS = ["3M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "20Y", "30Y"];
const WIDTH = 5, DEPTH = 11, HEIGHT = 2.6, TOP_YIELD = 6;
const COLORS = ["#0d4a35", "#1c7a4f", "#5aa53a", "#b7e32e", "#f3fbd0"].map((c) => new THREE.Color(c));

function colorFor(yieldPct: number) {
  const position = Math.min(0.999, Math.max(0, yieldPct / TOP_YIELD)) * (COLORS.length - 1);
  const i = Math.floor(position);
  return COLORS[i].clone().lerp(COLORS[i + 1], position - i);
}

function label(text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 96;
  const pen = canvas.getContext("2d")!;
  pen.font = "500 52px system-ui, sans-serif";
  pen.fillStyle = "#a9c2b4";
  pen.textAlign = "center"; pen.textBaseline = "middle";
  pen.fillText(text, 128, 48);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false }));
  sprite.scale.set(0.9, 0.34, 1);
  return sprite;
}

export default function YieldSurface({ weeks, index }: { weeks: Week[]; index: number }) {
  const box = useRef<HTMLDivElement>(null);
  const moveLine = useRef<(i: number) => void>(undefined);
  const [failed, setFailed] = useState(false);
  const current = useRef(index);
  current.current = index;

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

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(8.4, 4.6, 3.4);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.7, 0);
    controls.enableZoom = false; // leaves the mouse wheel free to scroll the page
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;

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
    scene.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      vertexColors: true, side: THREE.DoubleSide, roughness: 0.75,
    })));
    scene.add(new THREE.HemisphereLight("#ffffff", "#0a3b2a", 2.2));
    const sun = new THREE.DirectionalLight("#ffffff", 1.8);
    sun.position.set(6, 8, 3);
    scene.add(sun);

    // Floor grid and labels
    const grid: THREE.Vector3[] = [];
    const lastYear = Number(solid[solid.length - 1].date.slice(0, 4));
    for (let year = 2007; year <= lastYear; year++) {
      const z = pz(`${year}-01-01`);
      grid.push(new THREE.Vector3(-WIDTH / 2, 0, z), new THREE.Vector3(WIDTH / 2, 0, z));
      if ((lastYear - year) % 4 === 0) {
        const s = label(String(year)); s.position.set(WIDTH / 2 + 0.6, 0, z); scene.add(s);
      }
    }
    TENORS.forEach((tenor, i) => {
      grid.push(new THREE.Vector3(px(i), 0, -DEPTH / 2), new THREE.Vector3(px(i), 0, DEPTH / 2));
      if (["3M", "2Y", "5Y", "10Y", "30Y"].includes(tenor)) {
        const s = label(tenor); s.position.set(px(i), 0, DEPTH / 2 + 0.5); scene.add(s);
      }
    });
    [2, 4, 6].forEach((v) => {
      grid.push(new THREE.Vector3(-WIDTH / 2, py(v), -DEPTH / 2), new THREE.Vector3(WIDTH / 2, py(v), -DEPTH / 2));
      grid.push(new THREE.Vector3(-WIDTH / 2, py(v), -DEPTH / 2), new THREE.Vector3(-WIDTH / 2, py(v), DEPTH / 2));
      const s = label(`${v}%`); s.position.set(-WIDTH / 2, py(v), DEPTH / 2 + 0.4); scene.add(s);
    });
    scene.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(grid), new THREE.LineBasicMaterial({ color: "#1d5140" }),
    ));

    // The orange ridge marks the selected week
    const ridge = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: "#ff6b3d" }));
    scene.add(ridge);
    const render = () => renderer.render(scene, camera);
    moveLine.current = (i) => {
      const week = weeks[i];
      const points = TENORS.flatMap((tenor, col) => {
        const v = week.yields[tenor];
        return v == null ? [] : [new THREE.Vector3(px(col), py(v) + 0.03, pz(week.date))];
      });
      const path = new THREE.CurvePath<THREE.Vector3>();
      for (let p = 1; p < points.length; p++) path.add(new THREE.LineCurve3(points[p - 1], points[p]));
      ridge.geometry.dispose();
      ridge.geometry = new THREE.TubeGeometry(path, 60, 0.045, 6);
      render();
    };

    const watcher = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = holder;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      // Keep the same width in view on every screen shape
      camera.fov = Math.min(86, (360 / Math.PI) * Math.atan(Math.tan((42 * Math.PI) / 180) / camera.aspect));
      camera.updateProjectionMatrix();
      render();
    });
    watcher.observe(holder);
    controls.addEventListener("change", render);
    moveLine.current(current.current);

    return () => {
      moveLine.current = undefined;
      watcher.disconnect();
      controls.dispose();
      scene.traverse((item) => {
        if (item instanceof THREE.Mesh || item instanceof THREE.LineSegments) item.geometry.dispose();
        if (item instanceof THREE.Sprite) item.material.map?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [weeks]);

  useEffect(() => moveLine.current?.(index), [index]);

  if (failed) return <p className="lead">This browser cannot show 3D graphics. The charts above have the same data.</p>;
  return (
    <div
      className="surface" ref={box} role="img"
      aria-label="3D surface of Treasury yields by maturity and week since 2006. The charts above show the same data."
    />
  );
}
