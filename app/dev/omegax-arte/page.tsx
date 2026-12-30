import { notFound } from "next/navigation";
import { ArtWall } from "@/components/aprender/OmegaXArtWall";

/** Visual regression wall: the teachers in every state, and every painted piece. Development only. */
export default function Page() { if (process.env.NODE_ENV === "production") notFound(); return <ArtWall />; }
