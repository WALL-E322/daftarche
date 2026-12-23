import { BrickWall, HardHat, Receipt, Truck, Package, Wrench, Zap, Droplets, PaintRoller, Hammer, Lamp, DoorOpen, type LucideIcon } from 'lucide-react';
const MAP: Record<string, LucideIcon> = { BrickWall, HardHat, Receipt, Truck, Package, Wrench, Zap, Droplets, PaintRoller, Hammer, Lamp, DoorOpen };
export function CatIcon({ name, size = 20, className }: { name?: string | null; size?: number; className?: string }) {
  const I = (name && MAP[name]) || Package;
  return <I size={size} strokeWidth={1.75} className={className} aria-hidden />;
}
