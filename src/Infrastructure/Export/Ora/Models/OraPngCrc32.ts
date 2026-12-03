export class OraPngCrc32
{
  private static table: Uint32Array | null = null;

  static checksum(bytes: Uint8Array, start: number, length: number): number
  {
    if (OraPngCrc32.table === null) {
      OraPngCrc32.table = OraPngCrc32.buildTable();
    }

    const table = OraPngCrc32.table;
    let crc = 0xffffffff;

    for (let index = start; index < start + length; index += 1) {
      crc = table[(crc ^ bytes[index]!) & 0xff]! ^ (crc >>> 8);
    }

    return (crc ^ 0xffffffff) >>> 0;
  }

  private static buildTable(): Uint32Array
  {
    const table = new Uint32Array(256);

    for (let value = 0; value < 256; value += 1) {
      let entry = value;

      for (let bit = 0; bit < 8; bit += 1) {
        entry = entry % 2 === 0 ? entry >>> 1 : (entry >>> 1) ^ 0xedb88320;
      }

      table[value] = entry;
    }

    return table;
  }
}
