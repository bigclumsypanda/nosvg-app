export interface SqlExecResult
{
  readonly rowsAffected: number;
  readonly lastInsertId: number | null;
}
