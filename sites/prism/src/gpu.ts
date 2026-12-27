import type { Gpu } from "vgpu";

// vgpu and the shaders load beside the first print instead of delaying the
// app. Browsers without WebGPU skip the download and use Canvas 2D.
export const loadGpu = () => import("./gpu-finish");

export async function openGpu(): Promise<Gpu | null> {
  if (!("gpu" in navigator)) return null;
  try {
    const { init } = await loadGpu();
    return await init();
  } catch {
    return null;
  }
}
