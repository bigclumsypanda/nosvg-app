export interface ProjectStatusNotices
{
  readonly notice: string | null;
  readonly error: string | null;
  readonly showNotice: (message: string | null) => void;
  readonly showError: (message: string | null) => void;
}
