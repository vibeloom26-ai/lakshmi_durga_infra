import { useQuery } from "@tanstack/react-query";
import type { ComponentProps, ImgHTMLAttributes } from "react";
import { MaskImage } from "@/components/motion";
import { apiConfig } from "@/lib/platform/api";
import { managedImage, readMedia } from "@/lib/platform/media";

type Props = ImgHTMLAttributes<HTMLImageElement> & { source: string };
/** Returns a function that turns image names into their current Cloudinary links. */
export function useImageResolver() {
  const { data } = useQuery({ queryKey: ["public-media"], enabled: Boolean(apiConfig.baseUrl), queryFn: () => readMedia(), staleTime: 30_000, refetchInterval: 30_000 });
  return (source: string) => managedImage(source, data);
}
export const useManagedImageUrl = (source: string) => useImageResolver()(source);
export function ManagedImage({ source, alt, ...props }: Props) {
  const url = useManagedImageUrl(source);
  return <img {...props} src={url} alt={alt || ""} />;
}
/** An admin-managed image with the site's soft reveal. */
export function ManagedMaskImage({
  source,
  ...props
}: Omit<ComponentProps<typeof MaskImage>, "src"> & { source: string }) {
  return <MaskImage {...props} src={useManagedImageUrl(source)} />;
}
