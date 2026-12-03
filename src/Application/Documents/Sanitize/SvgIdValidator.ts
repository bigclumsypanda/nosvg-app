import { SVG_LIMITS } from "../Config/SvgLimits";

export class SvgIdValidator
{
  static isValidId(value: string): boolean
  {
    if (value.length === 0 || value.length > SVG_LIMITS.maxIdLength) {
      return false;
    }

    return /^[A-Za-z0-9._:-]+$/.test(value) && !/\s/.test(value);
  }

  static isValidManagedId(value: string): boolean
  {
    return (
      value.length > 0
      && value.length <= SVG_LIMITS.maxIdLength
      && /^[A-Za-z0-9]/.test(value)
      && /^[A-Za-z0-9._-]*$/.test(value)
    );
  }
}
