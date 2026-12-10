import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ExternalLink, Pause, Play } from 'lucide-react';
import type { CountryProfile, GlobalEvent, PublisherRecord, SeverityLevel } from '../types/watch24';

export interface EarthGlobe3DHandle {
  flyTo: (lat: number, lng: number, distance?: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
}

interface EarthGlobe3DProps {
  events: GlobalEvent[];
  selectedEvent: GlobalEvent | null;
  onSelectEvent: (ev: GlobalEvent) => void;
  onSelectCountry: (codeOrName: string) => void;
  onInspectEvent?: (ev: GlobalEvent) => void;
  theme: 'dark' | 'light';
  showBorders: boolean;
  showPublishers: boolean;
  publishers: PublisherRecord[];
  countries: CountryProfile[];
}

interface GeoFeature {
  type: string;
  properties?: Record<string, string>;
  geometry?: {
    type?: string;
    coordinates?: unknown;
  };
}

interface GeoJsonCollection {
  features?: GeoFeature[];
}

const SEVERITY_HEX: Record<SeverityLevel, number> = {
  Major: 0xef4444,
  Moderate: 0xf59e0b,
  Minor: 0x2563eb,
};

const _targetCamPos = new THREE.Vector3();

function latLngToVector3(lat: number, lng: number, radius: number, out = new THREE.Vector3()): THREE.Vector3 {
  const phi = ((lng + 180) * Math.PI) / 180;
  const theta = ((90 - lat) * Math.PI) / 180;
  out.set(
    -radius * Math.cos(phi) * Math.sin(theta),
    radius * Math.cos(theta),
    radius * Math.sin(phi) * Math.sin(theta)
  );
  return out;
}

function vector3ToLatLng(point: THREE.Vector3): { lat: number; lng: number } {
  const n = point.clone().normalize();
  const theta = Math.acos(Math.max(-1, Math.min(1, n.y)));
  const lat = 90 - (theta * 180) / Math.PI;
  let phi = Math.atan2(n.z, -n.x);
  if (phi < 0) phi += 2 * Math.PI;
  let lng = (phi * 180) / Math.PI - 180;
  if (lng > 180) lng -= 360;
  if (lng < -180) lng += 360;
  return { lat, lng };
}

function pointInRing(lon: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = Number(ring[i][0]);
    const yi = Number(ring[i][1]);
    const xj = Number(ring[j][0]);
    const yj = Number(ring[j][1]);
    if (Math.abs(xi - xj) > 180) continue; // skip antimeridian wrap segment
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygonRings(lon: number, lat: number, rings: number[][][]): boolean {
  if (!rings.length || !pointInRing(lon, lat, rings[0])) return false;
  for (let i = 1; i < rings.length; i++) {
    if (pointInRing(lon, lat, rings[i])) return false;
  }
  return true;
}

function findCountryInGeoJson(
  lat: number,
  lng: number,
  geojson: GeoJsonCollection | null
): string | null {
  if (!geojson?.features?.length) return null;
  for (const feature of geojson.features) {
    const geom = feature.geometry;
    if (!geom?.coordinates) continue;
    let matched = false;
    if (geom.type === 'Polygon') {
      matched = pointInPolygonRings(lng, lat, geom.coordinates as number[][][]);
    } else if (geom.type === 'MultiPolygon') {
      const polys = geom.coordinates as number[][][][];
      for (const poly of polys) {
        if (pointInPolygonRings(lng, lat, poly)) {
          matched = true;
          break;
        }
      }
    }
    if (matched) {
      const props = feature.properties || {};
      const iso = props.ISO_A2 || props['ISO3166-1-Alpha-2'] || '';
      const name = props.ADMIN || props.name || props.NAME || '';
      if (iso && iso !== '-99') return iso;
      if (name) return name;
    }
  }
  return null;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function drawPolygonRings(
  ctx: CanvasRenderingContext2D,
  rings: number[][][],
  width: number,
  height: number
) {
  ctx.beginPath();
  for (const ring of rings) {
    if (!Array.isArray(ring) || ring.length < 2) continue;
    let prevLon: number | null = null;
    for (let i = 0; i < ring.length; i++) {
      const pt = ring[i];
      if (!Array.isArray(pt) || pt.length < 2) continue;
      const lon = Number(pt[0]);
      const lat = Number(pt[1]);
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
      const x = ((lon + 180) / 360) * width;
      const y = ((90 - lat) / 180) * height;
      // Avoid horizontal wrap-around streaks across the antimeridian
      if (i === 0 || (prevLon !== null && Math.abs(lon - prevLon) > 180)) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
      prevLon = lon;
    }
  }
}

function renderEarthTexture(
  geojson: GeoJsonCollection | null,
  isDark: boolean,
  showBorders: boolean
): HTMLCanvasElement {
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Ocean gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (isDark) {
    oceanGrad.addColorStop(0, '#071325');
    oceanGrad.addColorStop(0.5, '#0b1d36');
    oceanGrad.addColorStop(1, '#061120');
  } else {
    oceanGrad.addColorStop(0, '#dbeafe');
    oceanGrad.addColorStop(0.5, '#bfdbfe');
    oceanGrad.addColorStop(1, '#dbeafe');
  }
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle lat/lon graticule
  ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.10)' : 'rgba(30, 64, 175, 0.10)';
  ctx.lineWidth = 1;
  for (let lon = -180; lon <= 180; lon += 15) {
    const x = ((lon + 180) / 360) * width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const y = ((90 - lat) / 180) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Equator accent
  ctx.strokeStyle = isDark ? 'rgba(59, 130, 246, 0.22)' : 'rgba(37, 99, 235, 0.20)';
  ctx.beginPath();
  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);
  ctx.stroke();

  if (geojson?.features?.length) {
    const landFill = isDark ? '#1e293b' : '#f1f5f9';
    const borderStroke = isDark ? '#475569' : '#64748b';

    ctx.fillStyle = landFill;
    ctx.strokeStyle = showBorders ? borderStroke : landFill;
    ctx.lineWidth = showBorders ? 1.1 : 0.6;
    ctx.lineJoin = 'round';

    for (const feature of geojson.features) {
      const geom = feature.geometry;
      if (!geom?.coordinates) continue;
      if (geom.type === 'Polygon') {
        drawPolygonRings(ctx, geom.coordinates as number[][][], width, height);
        ctx.fill();
        ctx.stroke();
      } else if (geom.type === 'MultiPolygon') {
        const polys = geom.coordinates as number[][][][];
        for (const poly of polys) {
          drawPolygonRings(ctx, poly, width, height);
          ctx.fill();
          ctx.stroke();
        }
      }
    }
  }

  return canvas;
}

export const EarthGlobe3D = React.forwardRef<EarthGlobe3DHandle, EarthGlobe3DProps>(
  (
    {
      events,
      selectedEvent,
      onSelectEvent,
      onSelectCountry,
      onInspectEvent,
      theme,
      showBorders,
      showPublishers,
      publishers,
      countries,
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [geojson, setGeojson] = useState<GeoJsonCollection | null>(null);
    const [autoSpin, setAutoSpin] = useState(true);
    const [hoveredEvent, setHoveredEvent] = useState<GlobalEvent | null>(null);

    const callbacksRef = useRef({
      onSelectEvent,
      onSelectCountry,
      onInspectEvent,
    });
    callbacksRef.current = { onSelectEvent, onSelectCountry, onInspectEvent };

    const geojsonRef = useRef<GeoJsonCollection | null>(null);
    geojsonRef.current = geojson;

    const autoSpinRef = useRef(autoSpin);
    autoSpinRef.current = autoSpin;

    const sceneRefs = useRef<{
      renderer?: THREE.WebGLRenderer;
      scene?: THREE.Scene;
      camera?: THREE.PerspectiveCamera;
      controls?: OrbitControls;
      earthMesh?: THREE.Mesh;
      earthMaterial?: THREE.MeshStandardMaterial;
      atmosphereMat?: THREE.MeshBasicMaterial;
      starsPoints?: THREE.Points;
      markersGroup?: THREE.Group;
      publishersGroup?: THREE.Group;
      markerMeshes: THREE.Mesh[];
      flyTarget?: THREE.Vector3 | null;
      isSoftwareGl: boolean;
      requestRender: () => void;
    }>({
      markerMeshes: [],
      flyTarget: null,
      isSoftwareGl: false,
      requestRender: () => {},
    });

    // Load Natural Earth GeoJSON once
    useEffect(() => {
      let cancelled = false;
      fetch('/api/countries/geojson')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!cancelled && data?.features) {
            setGeojson(data as GeoJsonCollection);
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        flyTo: (lat: number, lng: number, distance = 2.45) => {
          const clampedDist = Math.max(1.45, Math.min(4.2, distance));
          latLngToVector3(lat, lng, clampedDist, _targetCamPos);
          sceneRefs.current.flyTarget = _targetCamPos.clone();
          setAutoSpin(false);
          sceneRefs.current.requestRender();
        },
        zoomIn: () => {
          const { camera, controls, requestRender } = sceneRefs.current;
          if (!camera || !controls) return;
          const dist = camera.position.length();
          const nextDist = Math.max(1.45, dist * 0.8);
          camera.position.setLength(nextDist);
          controls.update();
          requestRender();
        },
        zoomOut: () => {
          const { camera, controls, requestRender } = sceneRefs.current;
          if (!camera || !controls) return;
          const dist = camera.position.length();
          const nextDist = Math.min(4.4, dist * 1.25);
          camera.position.setLength(nextDist);
          controls.update();
          requestRender();
        },
        resetView: () => {
          latLngToVector3(20, 12, 2.85, _targetCamPos);
          sceneRefs.current.flyTarget = _targetCamPos.clone();
          sceneRefs.current.requestRender();
        },
      }),
      []
    );

    // Initialize Three.js WebGL scene once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      sceneRefs.current.isSoftwareGl = isSoftwareGl;

      const width = container.clientWidth || 800;
      const height = container.clientHeight || 460;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(theme === 'dark' ? 0x060a12 : 0xeff6ff);

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      latLngToVector3(20, 12, 2.85, camera.position);

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // Studio environment reflections
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envTarget.texture;
      pmremGenerator.dispose();

      // Warm key light + cool sky/ground fill
      const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.85);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
      keyLight.position.set(5, 3, 4);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
      rimLight.position.set(-4, -2, -4);
      scene.add(rimLight);

      // Earth sphere
      const earthGeo = new THREE.SphereGeometry(1, 64, 48);
      const initialCanvas = renderEarthTexture(null, theme === 'dark', true);
      const initialTex = new THREE.CanvasTexture(initialCanvas);
      initialTex.colorSpace = THREE.SRGBColorSpace;
      initialTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

      const earthMaterial = new THREE.MeshStandardMaterial({
        map: initialTex,
        roughness: 0.72,
        metalness: 0.08,
      });
      const earthMesh = new THREE.Mesh(earthGeo, earthMaterial);
      scene.add(earthMesh);

      // Atmospheric halo shell
      const atmosGeo = new THREE.SphereGeometry(1.032, 48, 36);
      const atmosphereMat = new THREE.MeshBasicMaterial({
        color: theme === 'dark' ? 0x3b82f6 : 0x60a5fa,
        transparent: true,
        opacity: theme === 'dark' ? 0.16 : 0.12,
        side: THREE.BackSide,
        depthWrite: false,
      });
      const atmosMesh = new THREE.Mesh(atmosGeo, atmosphereMat);
      scene.add(atmosMesh);

      // Subtle starfield
      const starCount = 420;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const r = 14 + (i % 7) * 1.5;
        const theta = ((i * 137.5) % 360) * (Math.PI / 180);
        const phi = Math.acos(2 * ((i * 0.6180339) % 1) - 1);
        starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = r * Math.cos(phi);
        starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      const starMat = new THREE.PointsMaterial({
        color: 0xcbd5e1,
        size: 0.055,
        transparent: true,
        opacity: theme === 'dark' ? 0.65 : 0.08,
      });
      const starsPoints = new THREE.Points(starGeo, starMat);
      scene.add(starsPoints);

      const markersGroup = new THREE.Group();
      scene.add(markersGroup);
      const publishersGroup = new THREE.Group();
      scene.add(publishersGroup);

      // Orbit controls
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enablePan = false;
      controls.minDistance = 1.45;
      controls.maxDistance = 4.4;
      controls.rotateSpeed = 0.65;
      controls.zoomSpeed = 0.85;
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.autoRotate = !isSoftwareGl && autoSpinRef.current;
      controls.autoRotateSpeed = 0.55;

      const onControlStart = () => {
        sceneRefs.current.flyTarget = null;
      };
      controls.addEventListener('start', onControlStart);

      if (!isSoftwareGl) {
        try {
          renderer.compile(scene, camera);
        } catch {
          // Ignore shader pre-warm issues on constrained contexts
        }
      }

      // Raycasting for hover & click
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downPos = { x: 0, y: 0 };
      let lastHoverCheck = 0;

      const updatePointer = (ev: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (ev: PointerEvent) => {
        downPos = { x: ev.clientX, y: ev.clientY };
      };

      const onPointerMove = (ev: PointerEvent) => {
        const now = Date.now();
        if (now - lastHoverCheck < 50) return;
        lastHoverCheck = now;
        updatePointer(ev);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(sceneRefs.current.markerMeshes, false);
        if (hits.length > 0) {
          const evData = hits[0].object.userData?.event as GlobalEvent | undefined;
          renderer.domElement.style.cursor = 'pointer';
          if (evData) setHoveredEvent(evData);
        } else {
          renderer.domElement.style.cursor = 'grab';
          setHoveredEvent(null);
        }
      };

      const onPointerUp = (ev: PointerEvent) => {
        const dx = ev.clientX - downPos.x;
        const dy = ev.clientY - downPos.y;
        if (dx * dx + dy * dy > 36) return; // Dragged rather than clicked
        updatePointer(ev);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(sceneRefs.current.markerMeshes, false);
        if (hits.length > 0) {
          const evData = hits[0].object.userData?.event as GlobalEvent | undefined;
          if (evData) {
            setAutoSpin(false);
            callbacksRef.current.onSelectEvent(evData);
            if (evData.countryCode && evData.countryCode !== 'UN') {
              callbacksRef.current.onSelectCountry(evData.countryCode);
            }
            latLngToVector3(evData.lat, evData.lng, Math.min(camera.position.length(), 2.2), _targetCamPos);
            sceneRefs.current.flyTarget = _targetCamPos.clone();
            sceneRefs.current.requestRender();
            return;
          }
        }

        // Click on Earth landmass selects country
        const earthHit = raycaster.intersectObject(earthMesh, false);
        if (earthHit.length > 0) {
          const { lat, lng } = vector3ToLatLng(earthHit[0].point);
          const matched = findCountryInGeoJson(lat, lng, geojsonRef.current);
          if (matched) {
            setAutoSpin(false);
            callbacksRef.current.onSelectCountry(matched);
            latLngToVector3(lat, lng, Math.min(camera.position.length(), 2.35), _targetCamPos);
            sceneRefs.current.flyTarget = _targetCamPos.clone();
            sceneRefs.current.requestRender();
          }
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      // Render loop
      let frameId = 0;
      let disposed = false;
      let prevTime = performance.now();

      function afterDraw(cb: () => void) {
        if (disposed) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(cb, 80);
        }
      }

      let renderBusy = false;
      let renderDirty = false;

      const drawFrame = () => {
        if (disposed) return;
        const now = performance.now();
        const delta = Math.min(0.1, (now - prevTime) / 1000);
        prevTime = now;

        const target = sceneRefs.current.flyTarget;
        if (target) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, target.x, 5.5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, target.y, 5.5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, target.z, 5.5, delta);
          if (camera.position.distanceTo(target) < 0.015) {
            camera.position.copy(target);
            sceneRefs.current.flyTarget = null;
          }
        }

        controls.autoRotate = !isSoftwareGl && autoSpinRef.current && !sceneRefs.current.flyTarget;
        controls.update();
        renderer.render(scene, camera);
      };

      const requestRender = () => {
        if (disposed) return;
        if (!isSoftwareGl) return; // Continuous rAF handles GPU mode
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          drawFrame();
          afterDraw(() => {
            renderBusy = false;
            if (renderDirty || sceneRefs.current.flyTarget) {
              requestRender();
            }
          });
        });
      };

      const tick = () => {
        if (disposed) return;
        drawFrame();
        frameId = requestAnimationFrame(tick);
      };

      sceneRefs.current.renderer = renderer;
      sceneRefs.current.scene = scene;
      sceneRefs.current.camera = camera;
      sceneRefs.current.controls = controls;
      sceneRefs.current.earthMesh = earthMesh;
      sceneRefs.current.earthMaterial = earthMaterial;
      sceneRefs.current.atmosphereMat = atmosphereMat;
      sceneRefs.current.starsPoints = starsPoints;
      sceneRefs.current.markersGroup = markersGroup;
      sceneRefs.current.publishersGroup = publishersGroup;
      sceneRefs.current.requestRender = requestRender;

      controls.addEventListener('change', requestRender);

      if (isSoftwareGl) {
        requestRender();
      } else {
        frameId = requestAnimationFrame(tick);
      }

      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(200, entry.contentRect.width);
        const h = Math.max(200, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      });
      resizeObserver.observe(container);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        controls.removeEventListener('start', onControlStart);
        controls.removeEventListener('change', requestRender);
        controls.dispose();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);

        earthGeo.dispose();
        earthMaterial.map?.dispose();
        earthMaterial.dispose();
        atmosGeo.dispose();
        atmosphereMat.dispose();
        starGeo.dispose();
        starMat.dispose();
        envTarget.dispose();
        renderer.dispose();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Update Earth texture & scene background when GeoJSON, theme, or borders change
    useEffect(() => {
      const { scene, renderer, earthMaterial, atmosphereMat, starsPoints, requestRender } = sceneRefs.current;
      if (!scene || !renderer || !earthMaterial) return;

      const isDark = theme === 'dark';
      scene.background = new THREE.Color(isDark ? 0x060a12 : 0xeff6ff);
      if (atmosphereMat) {
        atmosphereMat.color.setHex(isDark ? 0x3b82f6 : 0x60a5fa);
        atmosphereMat.opacity = isDark ? 0.16 : 0.12;
      }
      if (starsPoints) {
        (starsPoints.material as THREE.PointsMaterial).opacity = isDark ? 0.65 : 0.08;
      }

      const nextCanvas = renderEarthTexture(geojson, isDark, showBorders);
      const nextTex = new THREE.CanvasTexture(nextCanvas);
      nextTex.colorSpace = THREE.SRGBColorSpace;
      nextTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

      const oldMap = earthMaterial.map;
      earthMaterial.map = nextTex;
      earthMaterial.needsUpdate = true;
      oldMap?.dispose();

      requestRender();
    }, [geojson, theme, showBorders]);

    // Sync event markers onto 3D globe
    useEffect(() => {
      const { markersGroup, requestRender } = sceneRefs.current;
      if (!markersGroup) return;

      // Clear and dispose previous markers
      while (markersGroup.children.length > 0) {
        const child = markersGroup.children[0];
        markersGroup.remove(child);
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
          else child.material.dispose();
        }
      }
      sceneRefs.current.markerMeshes = [];

      const pinGeoMajor = new THREE.SphereGeometry(0.021, 14, 14);
      const pinGeoMod = new THREE.SphereGeometry(0.017, 12, 12);
      const pinGeoMin = new THREE.SphereGeometry(0.013, 10, 10);

      for (const ev of events) {
        if (!Number.isFinite(ev.lat) || !Number.isFinite(ev.lng)) continue;
        const isSelected = selectedEvent?.id === ev.id;
        const geo =
          ev.severity === 'Major'
            ? pinGeoMajor.clone()
            : ev.severity === 'Moderate'
            ? pinGeoMod.clone()
            : pinGeoMin.clone();

        const mat = new THREE.MeshStandardMaterial({
          color: isSelected ? 0xffffff : SEVERITY_HEX[ev.severity],
          emissive: SEVERITY_HEX[ev.severity],
          emissiveIntensity: isSelected ? 1.15 : 0.65,
          roughness: 0.25,
          metalness: 0.15,
        });

        const mesh = new THREE.Mesh(geo, mat);
        latLngToVector3(ev.lat, ev.lng, isSelected ? 1.028 : 1.018, mesh.position);
        mesh.userData = { event: ev };
        markersGroup.add(mesh);
        sceneRefs.current.markerMeshes.push(mesh);

        if (isSelected) {
          const ringGeo = new THREE.RingGeometry(0.026, 0.036, 24);
          const ringMat = new THREE.MeshBasicMaterial({
            color: 0x3b82f6,
            side: THREE.DoubleSide,
          });
          const ring = new THREE.Mesh(ringGeo, ringMat);
          latLngToVector3(ev.lat, ev.lng, 1.022, ring.position);
          ring.lookAt(ring.position.clone().multiplyScalar(2));
          markersGroup.add(ring);
        }
      }

      pinGeoMajor.dispose();
      pinGeoMod.dispose();
      pinGeoMin.dispose();

      requestRender();
    }, [events, selectedEvent]);

    // Sync Publisher Hub pins onto 3D globe
    useEffect(() => {
      const { publishersGroup, requestRender } = sceneRefs.current;
      if (!publishersGroup) return;

      while (publishersGroup.children.length > 0) {
        const child = publishersGroup.children[0];
        publishersGroup.remove(child);
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
          else child.material.dispose();
        }
      }

      if (!showPublishers) {
        requestRender();
        return;
      }

      const countryLookup = new Map(countries.map((c) => [c.code.toUpperCase(), c]));
      const seen = new Set<string>();
      for (const pub of publishers) {
        if (!pub.enabled || pub.countryCode === 'GLOBAL') continue;
        const code = pub.countryCode.toUpperCase();
        if (seen.has(code)) continue;
        const country = countryLookup.get(code);
        if (!country) continue;
        seen.add(code);

        const boxGeo = new THREE.BoxGeometry(0.016, 0.016, 0.016);
        const boxMat = new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          emissive: 0x0284c7,
          emissiveIntensity: 0.5,
          roughness: 0.3,
        });
        const hub = new THREE.Mesh(boxGeo, boxMat);
        latLngToVector3(country.lat, country.lng, 1.016, hub.position);
        hub.lookAt(hub.position.clone().multiplyScalar(2));
        publishersGroup.add(hub);
      }

      requestRender();
    }, [showPublishers, publishers, countries]);

    const activeInspection = hoveredEvent || selectedEvent;

    return (
      <div className="relative w-full h-full select-none">
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Auto-Spin Toggle + Hint (Solid surface, no backdrop-blur over WebGL) */}
        <div className="absolute bottom-14 right-3 z-[400] flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoSpin((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/95 dark:bg-[#0D1117]/95 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#242C3A] shadow-md hover:bg-slate-50 dark:hover:bg-[#161C26] cursor-pointer"
          >
            {autoSpin ? <Pause className="w-3.5 h-3.5 text-blue-600" /> : <Play className="w-3.5 h-3.5 text-blue-600" />}
            {autoSpin ? 'Pause Spin' : 'Auto Spin'}
          </button>
        </div>

        {/* Clean Hover / Selected Event Card over 3D Globe */}
        {activeInspection && (
          <div className="hidden sm:block absolute bottom-14 left-3 z-[400] max-w-xs bg-white/95 dark:bg-[#0D1117]/95 border border-slate-200 dark:border-[#242C3A] rounded-xl p-3 shadow-lg">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
              <span
                className={
                  activeInspection.severity === 'Major'
                    ? 'text-red-500 font-semibold'
                    : activeInspection.severity === 'Moderate'
                    ? 'text-amber-500 font-semibold'
                    : 'text-blue-500 font-semibold'
                }
              >
                {activeInspection.severity}
              </span>{' '}
              · {activeInspection.category}
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2 leading-snug mb-1.5">
              {activeInspection.title}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="truncate">{activeInspection.locationName}</span>
              <a
                href={activeInspection.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline shrink-0 font-medium"
              >
                Source
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}
      </div>
    );
  }
);

EarthGlobe3D.displayName = 'EarthGlobe3D';
