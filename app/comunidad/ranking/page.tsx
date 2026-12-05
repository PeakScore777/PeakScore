import { redirect } from "next/navigation";

/**
 * Backward-compatible route for old mobile/desktop navigation links.
 * The ranking screen is not implemented on this branch yet; return visitors
 * to the live community instead of rendering a 404 page.
 */
export default function CommunityRankingRedirect(): never {
  redirect("/comunidad");
}
