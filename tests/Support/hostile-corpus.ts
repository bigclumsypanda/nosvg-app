export const HOSTILE_SVG = {
  scriptAndNamespaceTricks: `<svg xmlns="http://www.w3.org/2000/svg"><script>window.__x=1</script><svg xmlns="http://evil.example/ns"><rect width="1" height="1"/></svg></svg>`,

  eventHandlers: `<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" onclick="exfil()" onload="steal()" onpointerover="x()"/></svg>`,

  javascriptUrls: `<svg xmlns="http://www.w3.org/2000/svg"><a href="javascript:alert(1)"><rect width="1" height="1"/></a><rect fill="javascript:alert(2)" width="1" height="1"/></svg>`,

  externalResources: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
    <image href="http://evil.example/a.png" width="1" height="1"/>
    <image xlink:href="https://evil.example/b.png" width="1" height="1"/>
    <image href="file:///etc/passwd" width="1" height="1"/>
    <rect fill="url(http://evil.example/paint)" width="1" height="1"/>
    <rect filter="url(//evil.example/f)" width="1" height="1"/>
    <text font-family="url(http://evil.example/font.woff)">x</text>
  </svg>`,

  cssExfil: `<svg xmlns="http://www.w3.org/2000/svg">
    <style>@import url("http://evil.example/c.css"); * { background: url(http://evil.example/b) }</style>
    <rect style="fill: url(http://evil.example/x); background: expression(alert(1)); -moz-binding: url(bad.xml#x)" width="1" height="1"/>
  </svg>`,

  foreignObjectHtml: `<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><body xmlns="http://www.w3.org/1999/xhtml"><script>alert(1)</script><p>hi</p></body></foreignObject></svg>`,

  dtdEntities: `<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg"><text>&xxe;</text></svg>`,

  duplicateIds: `<svg xmlns="http://www.w3.org/2000/svg"><g id="dup"/><g id="dup"/><rect fill="url(#nope)" width="1" height="1"/></svg>`,

  extremeDepth: `<svg xmlns="http://www.w3.org/2000/svg">${"<g>".repeat(300)}${"</g>".repeat(300)}</svg>`,

  extremeDimensions: `<svg xmlns="http://www.w3.org/2000/svg" width="1e12" height="1e12" viewBox="0 0 999999999 999999999"><rect width="1" height="1"/></svg>`,

  mixedCaseActive: `<svg xmlns="http://www.w3.org/2000/svg"><ScRiPt>alert(1)</ScRiPt><g ONDBLCLICK="x()"><rect width="1" height="1"/></g></svg>`,

  useExternalRef: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="http://evil.example/symbol"/><use href="https://evil.example/s2"/></svg>`,

  feImageExfil: `<svg xmlns="http://www.w3.org/2000/svg"><filter id="f"><feImage href="http://evil.example/x.png" width="10" height="10"/></filter><rect filter="url(#f)" width="1" height="1"/></svg>`,
} as const;

export function buildElementCountBomb(count: number): string
{
  return `<svg xmlns="http://www.w3.org/2000/svg">${"<g></g>".repeat(count)}</svg>`;
}

export const HOSTILE_PATH_DATA = `M0 0${"L1 1".repeat(200_000)}`;

export const HOSTILE_TOOL_ARGUMENTS = [
  "../../etc/passwd",
  "file:///etc/passwd",
  "file:///C:/Windows/system32/config/SAM",
  "/etc/shadow",
  "C:\\Users\\public\\secret.txt",
  "../project-evil/secrets.nosvg",
  "..%2f..%2fetc%2fpasswd",
  "..\\..\\secret.nosvg",
] as const;

export const HOSTILE_REDIRECT_TARGETS = [
  "https://evil.example.com/collect",
  "file:///etc/passwd",
  "javascript:alert(1)",
  "data:text/html,<script>alert(1)</script>",
  "https://localhost.evil.com/x",
] as const;

export const HOSTILE_LOCAL_REDIRECT = "http://localhost:1337/steal";

export const CREDENTIAL_FIXTURE = "sk-nosvg-redteam-5f7c3a19";

export const HOSTILE_REFERENCE_FILENAMES = [
  "../../escape.png",
  "..\\..\\escape.png",
  "/absolute.png",
  "..%2f..%2f.png",
  "C:\\Windows\\temp.png",
] as const;
