"use client";

export function ConfirmDelete({ action, id, label = "Excluir", message = "Confirma a exclusão? Esta ação não pode ser desfeita." }: {
  action: (formData: FormData) => Promise<void>;
  id: string;
  label?: string;
  message?: string;
}) {
  return (
    <form action={action} onSubmit={(event) => {
      if (!window.confirm(message)) event.preventDefault();
    }}>
      <input type="hidden" name="id" value={id} />
      <button className="text-sm font-medium text-rose-700 hover:underline" type="submit">{label}</button>
    </form>
  );
}
