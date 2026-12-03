export interface FileDropInput
{
  readonly path?: string;
  readonly name: string;
  readonly content?: string;
  readonly blob?: Blob;
  readonly mimeType?: string;
  readonly error?: string;
}
