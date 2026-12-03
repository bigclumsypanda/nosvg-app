import type { ReactNode } from "react";

import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";

export function EditLockFieldset({ children }: { readonly children: ReactNode })
{
  const { locked } = useEditLock();

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0" data-edit-lock-fieldset="" disabled={locked}>
      {children}
    </fieldset>
  );
}
