import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { StaticIntelligenceCoreSVG } from './EduvanceArtwork';

function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('webgl2')));
  } catch {
    return false;
  }
}

class WebGLErrorBoundary extends Component<{ children: React.ReactNode; fallback: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const CoreScene: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  const { nodePositions, lineGeometry } = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const count = 12;
    for (let i = 0; i < count; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 1.85;
      pts.push(new THREE.Vector3(r * Math.sin(phi) * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi)));
    }
    const linePts: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      linePts.push(0, 0, 0, pts[i].x, pts[i].y, pts[i].z);
      const next = pts[(i + 1) % pts.length];
      linePts.push(pts[i].x, pts[i].y, pts[i].z, next.x, next.y, next.z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3));
    return { nodePositions: pts, lineGeometry: geo };
  }, []);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y += delta * 0.22;
    groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, state.pointer.y * 0.28, 0.05);
    groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, -state.pointer.x * 0.18, 0.05);
    if (ring1Ref.current) ring1Ref.current.rotation.z += delta * 0.3;
    if (ring2Ref.current) ring2Ref.current.rotation.x -= delta * 0.24;
  });

  return (
    <group ref={groupRef}>
      {/* Central Glass Icosahedron */}
      <mesh>
        <icosahedronGeometry args={[0.88, 1]} />
        <meshStandardMaterial color="#8B5CF6" wireframe transparent opacity={0.65} emissive="#6D28D9" emissiveIntensity={0.7} />
      </mesh>
      <mesh>
        <octahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial color="#22D3EE" emissive="#22D3EE" emissiveIntensity={1.1} roughness={0.2} metalness={0.5} />
      </mesh>

      {/* Orbital Rings */}
      <mesh ref={ring1Ref} rotation={[Math.PI / 3, 0.2, 0]}>
        <torusGeometry args={[1.55, 0.014, 12, 96]} />
        <meshBasicMaterial color="#8B5CF6" transparent opacity={0.55} />
      </mesh>
      <mesh ref={ring2Ref} rotation={[-Math.PI / 4, 0.6, 0]}>
        <torusGeometry args={[1.95, 0.012, 12, 96]} />
        <meshBasicMaterial color="#22D3EE" transparent opacity={0.4} />
      </mesh>

      {/* Connected Knowledge Nodes */}
      <lineSegments geometry={lineGeometry}>
        <lineBasicMaterial color="#60A5FA" transparent opacity={0.28} />
      </lineSegments>
      {nodePositions.map((p, idx) => (
        <mesh key={idx} position={[p.x, p.y, p.z]}>
          <sphereGeometry args={[idx % 3 === 0 ? 0.075 : 0.052, 14, 14]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? '#22D3EE' : '#A78BFA'}
            emissive={idx % 2 === 0 ? '#22D3EE' : '#8B5CF6'}
            emissiveIntensity={0.9}
          />
        </mesh>
      ))}
    </group>
  );
};

export const IntelligenceCore3D: React.FC = () => {
  const [supported, setSupported] = useState<boolean>(false);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setSupported(!reduced && canUseWebGL());
  }, []);

  if (!supported) return <StaticIntelligenceCoreSVG />;

  return (
    <WebGLErrorBoundary fallback={<StaticIntelligenceCoreSVG />}>
      <div className="w-full h-[320px] sm:h-[360px]" aria-label="Interactive 3D EDUVANCE Intelligence Core">
        <Suspense fallback={<StaticIntelligenceCoreSVG />}>
          <Canvas camera={{ position: [0, 0, 5.1], fov: 44 }} dpr={[1, 1.75]}>
            <ambientLight intensity={0.65} />
            <pointLight position={[4, 4, 4]} intensity={1.8} color="#8B5CF6" />
            <pointLight position={[-4, -3, 3]} intensity={1.4} color="#22D3EE" />
            <CoreScene />
          </Canvas>
        </Suspense>
      </div>
    </WebGLErrorBoundary>
  );
};

export default IntelligenceCore3D;
