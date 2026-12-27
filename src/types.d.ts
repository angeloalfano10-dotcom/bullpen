declare module "ola" {
  /** Numbers that glide towards whatever you last set them to. */
  export default function Ola<T extends Record<string, number>>(start: T, time?: number): T;
}
declare module "gifenc" {
  export function GIFEncoder(): { writeFrame(index: Uint8Array, width: number, height: number, opts?: { palette?: number[][]; delay?: number }): void; finish(): void; bytes(): Uint8Array };
  export function quantize(rgba: Uint8ClampedArray, colors: number): number[][];
  export function applyPalette(rgba: Uint8ClampedArray, palette: number[][]): Uint8Array;
}
declare module "lottie-web/build/player/lottie_light" {
  import lottie from "lottie-web";
  export default lottie;
}
