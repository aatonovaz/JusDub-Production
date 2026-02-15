import { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

const RobotMouth = () => {
  const mouthRef = useRef<THREE.Mesh>(null!);
  const jawRef = useRef<THREE.Group>(null!);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    // Mouth opens and closes like talking
    const mouthOpen = Math.abs(Math.sin(t * 3)) * 0.15;
    if (jawRef.current) {
      jawRef.current.position.y = -mouthOpen;
      jawRef.current.rotation.x = mouthOpen * 0.5;
    }
  });

  return (
    <group position={[0, -0.25, 0.65]}>
      {/* Upper lip */}
      <mesh>
        <boxGeometry args={[0.3, 0.04, 0.08]} />
        <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={0.5} />
      </mesh>
      {/* Lower jaw - animated */}
      <group ref={jawRef}>
        <mesh ref={mouthRef} position={[0, -0.06, 0]}>
          <boxGeometry args={[0.3, 0.04, 0.08]} />
          <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={0.5} />
        </mesh>
      </group>
    </group>
  );
};

const RobotEye = ({ position }: { position: [number, number, number] }) => {
  const eyeRef = useRef<THREE.Mesh>(null!);
  const pupilRef = useRef<THREE.Mesh>(null!);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    // Blinking
    const blink = Math.sin(t * 0.5) > 0.97 ? 0.1 : 1;
    if (eyeRef.current) {
      eyeRef.current.scale.y = blink;
    }
    // Pupil look around
    if (pupilRef.current) {
      pupilRef.current.position.x = Math.sin(t * 0.8) * 0.04;
      pupilRef.current.position.y = Math.cos(t * 0.6) * 0.02;
    }
  });

  return (
    <group position={position}>
      {/* Eye socket */}
      <mesh ref={eyeRef}>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={0.8} />
      </mesh>
      {/* Pupil */}
      <mesh ref={pupilRef} position={[0, 0, 0.1]}>
        <sphereGeometry args={[0.05, 12, 12]} />
        <meshStandardMaterial color="#0a0a0a" />
      </mesh>
    </group>
  );
};

const RobotBody = () => {
  const headRef = useRef<THREE.Group>(null!);
  const antennaRef = useRef<THREE.Mesh>(null!);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.5) * 0.15;
      headRef.current.rotation.x = Math.sin(t * 0.3) * 0.05;
      headRef.current.position.y = Math.sin(t * 0.7) * 0.03;
    }
    if (antennaRef.current) {
      antennaRef.current.rotation.z = Math.sin(t * 2) * 0.2;
    }
  });

  const headMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: new THREE.Color("#1a1a2e"),
    metalness: 0.8,
    roughness: 0.2,
  }), []);

  return (
    <group ref={headRef}>
      {/* Main head */}
      <mesh material={headMaterial}>
        <boxGeometry args={[0.9, 0.8, 0.7]} />
      </mesh>

      {/* Rounded edges visual - top */}
      <mesh position={[0, 0.42, 0]} material={headMaterial}>
        <boxGeometry args={[0.7, 0.08, 0.5]} />
      </mesh>

      {/* Face plate */}
      <mesh position={[0, 0, 0.36]}>
        <boxGeometry args={[0.8, 0.7, 0.02]} />
        <meshStandardMaterial
          color="#1e1e3a"
          metalness={0.9}
          roughness={0.1}
        />
      </mesh>

      {/* Eyes */}
      <RobotEye position={[-0.2, 0.1, 0.4]} />
      <RobotEye position={[0.2, 0.1, 0.4]} />

      {/* Mouth */}
      <RobotMouth />

      {/* Antenna */}
      <group position={[0, 0.5, 0]}>
        <mesh ref={antennaRef}>
          <cylinderGeometry args={[0.02, 0.02, 0.25]} />
          <meshStandardMaterial color="#a855f7" metalness={0.5} />
        </mesh>
        {/* Antenna tip glow */}
        <mesh position={[0, 0.15, 0]}>
          <sphereGeometry args={[0.05, 12, 12]} />
          <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={2} />
        </mesh>
      </group>

      {/* Ear pieces */}
      {[-0.5, 0.5].map((x) => (
        <mesh key={x} position={[x, 0, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.15, 12]} />
          <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={0.3} metalness={0.7} />
        </mesh>
      ))}

      {/* Side vents */}
      {[-0.46, 0.46].map((x) => (
        <group key={`vent-${x}`} position={[x, -0.15, 0.2]}>
          {[0, 0.08, 0.16].map((y, i) => (
            <mesh key={i} position={[0, y, 0]}>
              <boxGeometry args={[0.02, 0.03, 0.1]} />
              <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={0.4} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Neck */}
      <mesh position={[0, -0.5, 0]}>
        <cylinderGeometry args={[0.15, 0.2, 0.2]} />
        <meshStandardMaterial color="#1a1a2e" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
};

const RobotHead = ({ size = "sm" }: { size?: "sm" | "lg" }) => {
  const sizeClass = size === "lg" ? "w-full h-full" : "w-10 h-10 sm:w-12 sm:h-12";
  const cameraZ = size === "lg" ? 2.8 : 2.2;

  return (
    <div className={sizeClass}>
      <Canvas
        camera={{ position: [0, 0, cameraZ], fov: 35 }}
        style={{ background: "transparent" }}
        dpr={[1, 2]}
        gl={{ 
          alpha: true, 
          antialias: true,
          powerPreference: "high-performance",
          stencil: false,
          depth: true
        }}
      >
        <ambientLight intensity={0.3} />
        <pointLight position={[2, 2, 2]} intensity={1} color="#a855f7" />
        <pointLight position={[-2, 1, 1]} intensity={0.5} color="#22d3ee" />
        <RobotBody />
      </Canvas>
    </div>
  );
};

export default RobotHead;
