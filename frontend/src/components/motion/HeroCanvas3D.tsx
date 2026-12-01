import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { usePrefersReducedMotion } from './SmoothScroll';

/**
 * HeroCanvas3D
 *
 * Lightweight, GPU-friendly Three.js WebGL ambient layer rendering warm tactile
 * botanical/ceramic 3D forms (muted gold torus ring, terracotta ceramic sphere,
 * sage icosahedron) that drift softly with pointer parallax & scroll depth.
 * Automatically skipped on mobile viewports or when `prefers-reduced-motion` is set.
 */
export function HeroCanvas3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || window.innerWidth < 768) {
      return;
    }
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      return; // Fallback gracefully if WebGL is unavailable
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      100,
    );
    camera.position.z = 7.5;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight('#F5F0E6', 1.4);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#FFEAD0', 2.2);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#D87956', 1.1);
    rimLight.position.set(-5, -3, 2);
    scene.add(rimLight);

    const group = new THREE.Group();
    scene.add(group);

    // Sculptural ceramic plate ring (Muted Gold)
    const ringGeo = new THREE.TorusGeometry(1.45, 0.08, 24, 96);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#D8B86A',
      roughness: 0.32,
      metalness: 0.45,
      transparent: true,
      opacity: 0.72,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(-2.9, 1.35, -1.2);
    ringMesh.rotation.set(0.6, 0.3, 0.2);
    group.add(ringMesh);

    // Warm Terracotta sculptural sphere
    const orbGeo = new THREE.SphereGeometry(0.46, 32, 32);
    const orbMat = new THREE.MeshStandardMaterial({
      color: '#D87956',
      roughness: 0.48,
      metalness: 0.08,
      transparent: true,
      opacity: 0.88,
    });
    const orbMesh = new THREE.Mesh(orbGeo, orbMat);
    orbMesh.position.set(2.95, -1.3, 0.4);
    group.add(orbMesh);

    // Soft Sage faceted garnish prism
    const gemGeo = new THREE.IcosahedronGeometry(0.32, 0);
    const gemMat = new THREE.MeshStandardMaterial({
      color: '#A8B6A0',
      roughness: 0.45,
      metalness: 0.12,
      transparent: true,
      opacity: 0.75,
    });
    const gemMesh = new THREE.Mesh(gemGeo, gemMat);
    gemMesh.position.set(-2.35, -1.55, 0.6);
    group.add(gemMesh);

    let pointerX = 0;
    let pointerY = 0;
    let scrollFactor = 0;

    const onPointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    const onScroll = () => {
      scrollFactor = Math.min(1, window.scrollY / 600);
    };

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const t = clock.getElapsedTime();

      group.rotation.y += (pointerX * 0.18 - group.rotation.y) * 0.04;
      group.rotation.x += (-pointerY * 0.12 - group.rotation.x) * 0.04;
      group.position.y = -scrollFactor * 0.9;

      ringMesh.rotation.z = 0.2 + t * 0.08;
      orbMesh.position.y = -1.3 + Math.sin(t * 1.1) * 0.12;
      gemMesh.rotation.x = t * 0.22;
      gemMesh.rotation.y = t * 0.18;

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      ringGeo.dispose();
      ringMat.dispose();
      orbGeo.dispose();
      orbMat.dispose();
      gemGeo.dispose();
      gemMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [reducedMotion]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none z-10 overflow-hidden"
    />
  );
}
