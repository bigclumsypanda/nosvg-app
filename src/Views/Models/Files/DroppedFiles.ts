export class DroppedFiles
{
  static carriesFiles(transfer: DataTransfer | null): boolean
  {
    return transfer !== null && [...transfer.types].includes("Files");
  }

  static of(transfer: DataTransfer | null): readonly File[]
  {
    if (transfer === null) {
      return [];
    }

    return [...transfer.files].filter((file) => file.size > 0 || file.type !== "");
  }
}
