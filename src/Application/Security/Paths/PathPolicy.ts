import { SecurityError } from "@/Application/Errors/SecurityError";

import { ALLOWED_SCOPE_KINDS, PATH_SEPARATOR_PATTERN } from "../Config/PathPolicyConfig";
import type { PathScope } from "../Interfaces/PathScope";
import type { AbsolutePathKind } from "../Types/AbsolutePathKind";
import type { PathOperation } from "../Types/PathOperation";
import type { PathResolver } from "../Types/PathResolver";

export class PathPolicy
{
  static normalizeAbsolute(input: string): string
  {
    if (PathPolicy.hasNul(input)) {
      throw SecurityError.pathOutsideScope("Path contains a NUL byte.", undefined, input);
    }

    if (PathPolicy.hasUnqualifiedLeadingBackslash(input)) {
      throw SecurityError.pathOutsideScope("Path uses an unqualified leading backslash and is not absolute.", undefined, input);
    }

    const kind = PathPolicy.absolutePathKind(input);

    if (kind === null) {
      throw SecurityError.pathOutsideScope("Path is not absolute.", undefined, input);
    }

    const drive = /^[A-Za-z]:/.exec(input)?.[0];
    const pathWithoutDrive = drive === undefined ? input : input.slice(2);
    const segments = PathPolicy.splitSegments(pathWithoutDrive);

    if (segments === null) {
      throw SecurityError.pathOutsideScope("Path contains parent traversal ('..') or an embedded NUL.", undefined, input);
    }

    if (kind === "drive") {
      if (drive === undefined) {
        throw SecurityError.pathOutsideScope("Path is missing a drive prefix.", undefined, input);
      }

      return `${drive.toUpperCase()}/${segments.join("/")}`;
    }

    const prefix = kind === "unc" ? "//" : "/";

    return prefix + segments.join("/");
  }

  static isWithinRoot(candidateAbsolute: string, rootAbsolute: string): boolean
  {
    let candidateSegments: string[];
    let rootSegments: string[];
    let candidateKind: AbsolutePathKind | null;

    try {
      const normalizedCandidate = PathPolicy.normalizeAbsolute(candidateAbsolute);
      const normalizedRoot = PathPolicy.normalizeAbsolute(rootAbsolute);
      candidateKind = PathPolicy.absolutePathKind(normalizedCandidate);

      if (candidateKind !== PathPolicy.absolutePathKind(normalizedRoot)) {
        return false;
      }

      const candidateDrive = /^[A-Za-z]:/.test(normalizedCandidate);
      const rootDrive = /^[A-Za-z]:/.test(normalizedRoot);
      candidateSegments = PathPolicy.splitSegments(candidateDrive ? normalizedCandidate.slice(2) : normalizedCandidate) ?? [];
      rootSegments = PathPolicy.splitSegments(rootDrive ? normalizedRoot.slice(2) : normalizedRoot) ?? [];
    } catch {
      return false;
    }

    if (candidateSegments.length < rootSegments.length) {
      return false;
    }

    const compareCaseInsensitively = candidateKind === "drive" || candidateKind === "unc";

    return rootSegments.every((segment, index) => {
      const candidateSegment = candidateSegments[index];

      return compareCaseInsensitively ? candidateSegment?.toLowerCase() === segment.toLowerCase() : candidateSegment === segment;
    });
  }

  static authorizePath(candidate: string, scopes: readonly PathScope[], operation: PathOperation, resolve?: PathResolver): string
  {
    if (PathPolicy.hasNul(candidate)) {
      throw SecurityError.pathOutsideScope(`Rejected for ${operation}: path contains a NUL byte.`, operation, candidate);
    }

    if (!PathPolicy.isAbsoluteLexical(candidate)) {
      throw SecurityError.pathOutsideScope(`Rejected for ${operation}: path is not absolute; relative paths from untrusted sources are never opened.`, operation, candidate);
    }

    let normalized: string;

    try {
      normalized = PathPolicy.normalizeAbsolute(candidate);
    } catch {
      throw SecurityError.pathOutsideScope(`Rejected for ${operation}: path contains parent traversal ('..') or an embedded NUL.`, operation, candidate);
    }

    if (resolve !== undefined) {
      try {
        normalized = PathPolicy.normalizeAbsolute(resolve(normalized));
      } catch {
        throw SecurityError.pathOutsideScope(`Rejected for ${operation}: path could not be resolved.`, operation, candidate);
      }
    }

    const allowed = ALLOWED_SCOPE_KINDS[operation];

    for (const scope of scopes) {
      if (!allowed.has(scope.kind)) {
        continue;
      }

      let root: string;

      try {
        root = PathPolicy.normalizeAbsolute(scope.root);

        if (resolve !== undefined) {
          root = PathPolicy.normalizeAbsolute(resolve(root));
        }
      } catch {
        continue;
      }

      if (scope.kind === "userSelectedFile") {
        if (normalized === root) {
          return normalized;
        }

        continue;
      }

      if (PathPolicy.isWithinRoot(normalized, root)) {
        return normalized;
      }
    }

    throw SecurityError.pathOutsideScope(`Rejected for ${operation}: path is outside every allowed scope.`, operation, candidate);
  }

  static authorizeAppDataRelativePath(relativePath: string, appRoot: string, operation: "appdata.read" | "appdata.write" | "cache.write", resolve?: PathResolver): string
  {
    if (PathPolicy.hasNul(relativePath)) {
      throw SecurityError.pathOutsideScope(`Rejected for ${operation}: path contains a NUL byte.`, operation, relativePath);
    }

    if (
      PathPolicy.isAbsoluteLexical(relativePath)
      || PathPolicy.hasUnqualifiedLeadingBackslash(relativePath)
      || PathPolicy.hasUnqualifiedDrivePrefix(relativePath)
    ) {
      throw SecurityError.pathOutsideScope(`Rejected for ${operation}: app-owned access requires a relative path.`, operation, relativePath);
    }

    const segments = PathPolicy.splitSegments(relativePath);

    if (segments === null) {
      throw SecurityError.pathOutsideScope(`Rejected for ${operation}: app-owned path contains parent traversal ('..') or an embedded NUL.`, operation, relativePath);
    }

    let normalizedRoot = PathPolicy.normalizeAbsolute(appRoot);
    let candidate = segments.length === 0 ? normalizedRoot : `${normalizedRoot}/${segments.join("/")}`;

    if (resolve !== undefined) {
      try {
        normalizedRoot = PathPolicy.normalizeAbsolute(resolve(normalizedRoot));
        candidate = PathPolicy.normalizeAbsolute(resolve(PathPolicy.normalizeAbsolute(candidate)));
      } catch {
        throw SecurityError.pathOutsideScope(`Rejected for ${operation}: app-owned path could not be resolved.`, operation, relativePath);
      }
    }

    if (!PathPolicy.isWithinRoot(candidate, normalizedRoot)) {
      throw SecurityError.pathOutsideScope(`Rejected for ${operation}: app-owned path resolved outside the app directory.`, operation, relativePath);
    }

    return candidate;
  }

  private static hasNul(input: string): boolean
  {
    return input.includes("\0");
  }

  private static absolutePathKind(input: string): AbsolutePathKind | null
  {
    if (/^[A-Za-z]:[\\/]/.test(input)) {
      return "drive";
    }

    // A single leading backslash is drive-relative on Windows, not absolute; only a full UNC prefix is accepted.
    if (input.startsWith("\\\\") || input.startsWith("//")) {
      return "unc";
    }

    if (input.startsWith("/")) {
      return "posix";
    }

    return null;
  }

  private static isAbsoluteLexical(input: string): boolean
  {
    return PathPolicy.absolutePathKind(input) !== null;
  }

  private static hasUnqualifiedLeadingBackslash(input: string): boolean
  {
    return input.startsWith("\\") && !input.startsWith("\\\\");
  }

  private static hasUnqualifiedDrivePrefix(input: string): boolean
  {
    return /^[A-Za-z]:/.test(input) && !/^[A-Za-z]:[\\/]/.test(input);
  }

  private static splitSegments(input: string): string[] | null
  {
    const segments: string[] = [];

    for (const part of input.split(PATH_SEPARATOR_PATTERN)) {
      if (part === "" || part === ".") {
        continue;
      }

      if (part === ".." || part.includes("\0")) {
        return null;
      }

      segments.push(part);
    }

    return segments;
  }
}
