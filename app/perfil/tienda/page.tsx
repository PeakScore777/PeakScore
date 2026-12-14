import { redirect } from "next/navigation";

/** La tienda ahora es el Mercado, en la barra de navegación principal. */
export default function TiendaPage() {
  redirect("/mercado");
}
