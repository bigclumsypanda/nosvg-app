import type { ExternalOpenEvent } from "@/Application/Ports/Interfaces/ExternalOpenEvent";

import { MAX_EXTERNAL_OPEN_PATHS } from "../Config/ExternalOpenConfig";

export class ExternalOpenPathParser
{
  static parse(event: ExternalOpenEvent): readonly string[]
  {
    const paths: string[] = [];
    const seen = new Set<string>();

    for (const argument of event.args) {
      if (paths.length >= MAX_EXTERNAL_OPEN_PATHS) {
        break;
      }

      const path = ExternalOpenPathParser.parseArgument(argument, event.cwd);

      if (path === null) {
        continue;
      }

      const key = ExternalOpenPathParser.normalizePath(path);

      if (seen.has(key)) {
        continue;
      }

      seen.add(key);
      paths.push(path);
    }

    return paths;
  }

  static normalizePath(path: string): string
  {
    const normalized = path.replaceAll("\\", "/").replace(/\/+$/, "");

    return /^[A-Za-z]:\//.test(normalized) || normalized.startsWith("//") ? normalized.toLowerCase() : normalized;
  }

  private static parseArgument(argument: string, cwd: string): string | null
  {
    if (argument.length === 0 || argument.length > 32_768 || argument.includes("\0")) {
      return null;
    }

    if (argument === "--" || argument.startsWith("-")) {
      return null;
    }

    if (argument.toLowerCase().startsWith("file:")) {
      return ExternalOpenPathParser.parseFileUri(argument);
    }

    if (!ExternalOpenPathParser.isAbsolutePath(argument) && /^[A-Za-z][A-Za-z\d+.-]*:/.test(argument)) {
      return null;
    }

    let path: string | null;

    if (ExternalOpenPathParser.isAbsolutePath(argument)) {
      path = argument;
    } else if (ExternalOpenPathParser.isAbsolutePath(cwd)) {
      path = ExternalOpenPathParser.joinPath(cwd, argument);
    } else {
      path = null;
    }

    if (path === null || path.includes("\0") || ExternalOpenPathParser.hasParentTraversal(path)) {
      return null;
    }

    return ExternalOpenPathParser.isNoSvgPath(path) ? path : null;
  }

  private static parseFileUri(value: string): string | null
  {
    let uri: URL;

    try {
      uri = new URL(value);
    } catch {
      return null;
    }

    if (uri.protocol !== "file:" || uri.username !== "" || uri.password !== "" || uri.port !== "") {
      return null;
    }

    let decodedPath: string;

    try {
      decodedPath = decodeURIComponent(uri.pathname);
    } catch {
      return null;
    }

    if (decodedPath.includes("\0")) {
      return null;
    }

    const host = uri.hostname;
    const path = host !== "" && host.toLowerCase() !== "localhost" ? `//${host}${decodedPath}` : decodedPath;
    const windowsPath = /^\/[A-Za-z]:[\\/]/.test(path) ? path.slice(1) : path;

    if (ExternalOpenPathParser.hasParentTraversal(windowsPath) || !ExternalOpenPathParser.isNoSvgPath(windowsPath)) {
      return null;
    }

    return windowsPath;
  }

  private static isAbsolutePath(path: string): boolean
  {
    return path.startsWith("/") || /^\\\\/.test(path) || /^[A-Za-z]:[\\/]/.test(path);
  }

  private static joinPath(directory: string, relative: string): string
  {
    const separator = directory.includes("\\") && !directory.includes("/") ? "\\" : "/";

    return `${directory.replace(/[\\/]$/, "")}${separator}${relative}`;
  }

  private static hasParentTraversal(path: string): boolean
  {
    return path.split(/[\\/]/).some((part) => part === "..");
  }

  private static isNoSvgPath(path: string): boolean
  {
    return path.toLowerCase().endsWith(".nosvg");
  }
}
