import { startTransition, type FormEvent } from "react";

/**
 * Para formularios con `useActionState`: `<form onSubmit={sinReiniciar(action)}>` en vez
 * de `<form action={action}>`. React reinicia los campos de un `<form action>` cuando la
 * acción termina, también si el servidor la rechazó, y se pierde lo que la persona acaba
 * de escribir (AGENTS.md §5). Si al guardar bien hay que vaciarlo, se hace a propósito.
 */
export function sinReiniciar(accion: (formData: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    startTransition(() => accion(datos));
  };
}
