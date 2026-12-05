import { Canvas } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import { useEffect, useState } from "react";
export type RoomOptions = { room: string; material: string; colour: string; light: number };
function Block({
  position,
  size,
  colour,
}: {
  position: [number, number, number];
  size: [number, number, number];
  colour: string;
}) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={colour} roughness={0.8} />
    </mesh>
  );
}
export default function RoomScene(options: RoomOptions) {
  const [colours, setColours] = useState({ wall: "", floor: "", furniture: "", accent: "" });
  useEffect(() => {
    const style = getComputedStyle(document.documentElement);
    const resolveColour = (token: string) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext("2d");
      if (!context) return style.getPropertyValue(token).trim();
      context.fillStyle = style.getPropertyValue(token).trim();
      context.fillRect(0, 0, 1, 1);
      const pixel = context.getImageData(0, 0, 1, 1).data;
      return `rgb(${pixel[0] ?? 0}, ${pixel[1] ?? 0}, ${pixel[2] ?? 0})`;
    };
    setColours({
      wall: resolveColour(
        options.colour === "Charcoal"
          ? "--foreground"
          : options.colour === "Bronze"
            ? "--bronze"
            : "--background",
      ),
      floor: resolveColour(options.material === "Wood" ? "--bronze" : "--secondary"),
      furniture: resolveColour("--secondary"),
      accent: resolveColour("--foreground"),
    });
  }, [options.colour, options.material]);
  if (!colours.wall) return null;
  return (
    <Canvas shadows camera={{ position: [7, 5, 8], fov: 50 }}>
      <ambientLight intensity={options.light * 0.8} />
      <directionalLight position={[5, 8, 4]} intensity={options.light * 2} castShadow />
      <group position={[0, -0.5, 0]}>
        <Block position={[0, -0.1, 0]} size={[6, 0.2, 5]} colour={colours.floor} />
        <Block position={[0, 1.7, -2.5]} size={[6, 3.4, 0.12]} colour={colours.wall} />
        <Block position={[-3, 1.7, 0]} size={[0.12, 3.4, 5]} colour={colours.wall} />
        {options.room === "Kitchen" ? (
          <>
            <Block position={[0, 0.6, -2]} size={[4, 1.2, 0.8]} colour={colours.furniture} />
            <Block position={[0, 2.4, -2.1]} size={[4, 1, 0.6]} colour={colours.floor} />
            <Block position={[0, 0.65, 0.3]} size={[2.7, 1.3, 1.1]} colour={colours.floor} />
            <Block position={[0, 1.32, 0.3]} size={[2.9, 0.1, 1.2]} colour={colours.furniture} />
          </>
        ) : options.room === "Bedroom" ? (
          <>
            <Block position={[0, 0.35, -0.3]} size={[2.4, 0.6, 3]} colour={colours.furniture} />
            <Block position={[0, 0.95, -1.8]} size={[2.5, 1.4, 0.18]} colour={colours.floor} />
            <Block position={[-1.8, 0.45, -1.5]} size={[0.65, 0.9, 0.6]} colour={colours.floor} />
          </>
        ) : (
          <>
            <Block
              position={[-0.5, 0.45, -1.5]}
              size={[3.6, 0.6, 1.1]}
              colour={colours.furniture}
            />
            <Block position={[-0.5, 0.9, -1.95]} size={[3.6, 1, 0.3]} colour={colours.furniture} />
            <Block position={[-0.5, 0.27, 0.3]} size={[1.9, 0.5, 1.1]} colour={colours.floor} />
            <Block position={[2, 0.6, 0]} size={[0.85, 1.1, 0.85]} colour={colours.furniture} />
            <Block
              position={[-0.6, 0.02, 0.2]}
              size={[3.8, 0.03, 2.7]}
              colour={colours.furniture}
            />
          </>
        )}
        <Block position={[-2.4, 1, -1.8]} size={[0.1, 2, 0.1]} colour={colours.accent} />
      </group>
      <ContactShadows position={[0, -0.62, 0]} opacity={0.35} scale={12} blur={2.5} />
      <OrbitControls
        makeDefault
        minDistance={5}
        maxDistance={13}
        maxPolarAngle={Math.PI / 2.1}
        target={[0, 0.6, 0]}
      />
    </Canvas>
  );
}
