import Image from "next/image";

/** Official SHEWings logo, shown unmodified (aspect ratio preserved). */
export function Logo({ height = 40, priority = false }: { height?: number; priority?: boolean }) {
  const width = Math.round((521 / 186) * height);
  return <Image src="/logo.png" alt="SHEWings" width={width} height={height} priority={priority} style={{ height, width: "auto" }} />;
}
