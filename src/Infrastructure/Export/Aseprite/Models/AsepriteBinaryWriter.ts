export class AsepriteBinaryWriter
{
  private readonly parts: Uint8Array[] = [];
  private byteCount = 0;

  get byteLength(): number
  {
    return this.byteCount;
  }

  writeUint8(value: number): void
  {
    AsepriteBinaryWriter.assertUnsigned(value, 0xff, "BYTE");
    this.push(new Uint8Array([value & 0xff]));
  }

  writeUint16(value: number): void
  {
    AsepriteBinaryWriter.assertUnsigned(value, 0xffff, "WORD");
    this.push(new Uint8Array([value & 0xff, (value >> 8) & 0xff]));
  }

  writeInt16(value: number): void
  {
    if (!Number.isInteger(value) || value < -32768 || value > 32767) {
      throw new Error(`ASE writer needs a SHORT in [-32768, 32767], got ${value}`);
    }

    const unsigned = value & 0xffff;
    this.push(new Uint8Array([unsigned & 0xff, (unsigned >> 8) & 0xff]));
  }

  writeUint32(value: number): void
  {
    AsepriteBinaryWriter.assertUnsigned(value, 0xffffffff, "DWORD");
    this.push(new Uint8Array([value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >>> 24) & 0xff]));
  }

  writeBytes(bytes: Uint8Array): void
  {
    this.push(bytes);
  }

  writeZeros(count: number): void
  {
    this.push(new Uint8Array(count));
  }

  writeString(value: string): void
  {
    const encoded = new TextEncoder().encode(value);

    if (encoded.length > 0xffff) {
      throw new Error(`ASE writer cannot store a ${encoded.length}-byte layer name`);
    }

    this.writeUint16(encoded.length);
    this.push(encoded);
  }

  concat(): Uint8Array
  {
    const output = new Uint8Array(this.byteCount);
    let offset = 0;

    for (const part of this.parts) {
      output.set(part, offset);
      offset += part.length;
    }

    return output;
  }

  private push(part: Uint8Array): void
  {
    this.parts.push(part);
    this.byteCount += part.length;
  }

  private static assertUnsigned(value: number, max: number, kind: string): void
  {
    if (!Number.isInteger(value) || value < 0 || value > max) {
      throw new Error(`ASE writer needs a ${kind} in [0, ${max}], got ${value}`);
    }
  }
}
