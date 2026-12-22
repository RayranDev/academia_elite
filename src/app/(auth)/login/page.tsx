import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expirada?: string; clave?: string; verificado?: string }>;
}) {
  const sp = await searchParams;
  return (
    <LoginForm
      expirada={sp.expirada === "1"}
      claveCambiada={sp.clave === "1"}
      correoVerificado={sp.verificado === "1"}
    />
  );
}
