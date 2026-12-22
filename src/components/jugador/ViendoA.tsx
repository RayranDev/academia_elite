/**
 * Dice a quién pertenece lo que se muestra cuando la familia tiene más de un hijo.
 * Con un solo hijo no se pinta nada: esas cuentas no ven ningún cambio.
 */
export function ViendoA({ nombre, hay }: { nombre: string; hay: boolean }) {
  if (!hay) return null;
  return (
    <p className="text-sm font-semibold text-brand">
      Viendo a {nombre}
    </p>
  );
}
