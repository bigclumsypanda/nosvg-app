export class DefinitionIdWarnings
{
  static reassigned(requestedId: string | undefined, id: string): readonly { readonly code: string; readonly message: string }[]
  {
    if (requestedId === undefined || requestedId === id) {
      return [];
    }

    return [{
      code: "definition.id-reassigned",
      message: `id '${requestedId}' is already used by another element; this definition was created as '${id}'`,
    }];
  }
}
