// Asset base URL. Defaults to the Cloudflare R2 public bucket so the deployed
// app serves GLB/textures from CDN. Override with VITE_CDN='' to use local
// /public assets during development.
export const CDN =
  import.meta.env.VITE_CDN ?? 'https://pub-31719622eac14e7fbb5bef1905ca742d.r2.dev'

// prefix a /-rooted asset path with the CDN base
export const asset = (p) => CDN + p
