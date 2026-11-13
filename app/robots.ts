import type { MetadataRoute } from "next";
import { IS_BETA } from "@/lib/beta";

export default function robots(): MetadataRoute.Robots {
  if (IS_BETA) {
    return {
      rules: { userAgent: "*", disallow: "/" },
    };
  }

  return {
    rules: { userAgent: "*", allow: "/" },
  };
}
