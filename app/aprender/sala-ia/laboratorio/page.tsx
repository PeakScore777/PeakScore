import { redirect } from "next/navigation";

/** The laboratory is a scene of the campaign now: it is always entered through the lobby, which knows the save. */
export default function NemesisLaboratoryPage() {
  redirect("/aprender/sala-ia");
}
