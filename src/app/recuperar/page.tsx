import { RecuperarForm } from "@/components/auth/RecuperarForm";
import { primerValor, type Parametro } from "@/lib/parametros-url";

export const metadata = { title: "Recuperar acceso" };

// Next 16: searchParams es asíncrono. La activación de cuenta llega con
// ?paso=codigo&email=... (el correo precargado; el código lo tipea el usuario).
export default async function RecuperarPage({
  searchParams,
}: {
  searchParams: Promise<{ paso?: Parametro; email?: Parametro }>;
}) {
  const query = await searchParams;
  const email = primerValor(query.email);
  const paso = primerValor(query.paso);
  return (
    <RecuperarForm initialEmail={email ?? ""} directoACodigo={paso === "codigo"} />
  );
}
