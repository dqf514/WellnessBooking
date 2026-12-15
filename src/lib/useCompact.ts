import { useEffect, useState } from "react";

/**
 * 手机视口判定。数值必须与 src/pages/public/mobile/mobile.css 里
 * `@media (max-width: 700px)` 保持一致，改一处就要改另一处。
 */
export const COMPACT_QUERY = "(max-width: 700px)";

export function useCompact() {
  const [compact, setCompact] = useState(() => window.matchMedia(COMPACT_QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia(COMPACT_QUERY);
    const update = () => setCompact(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return compact;
}
