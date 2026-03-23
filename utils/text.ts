import type React from "react";

const L2C: Record<number, string> = {
  0x1100: "ㄱ",
  0x1101: "ㄲ",
  0x1102: "ㄴ",
  0x1103: "ㄷ",
  0x1104: "ㄸ",
  0x1105: "ㄹ",
  0x1106: "ㅁ",
  0x1107: "ㅂ",
  0x1108: "ㅃ",
  0x1109: "ㅅ",
  0x110a: "ㅆ",
  0x110b: "ㅇ",
  0x110c: "ㅈ",
  0x110d: "ㅉ",
  0x110e: "ㅊ",
  0x110f: "ㅋ",
  0x1110: "ㅌ",
  0x1111: "ㅍ",
  0x1112: "ㅎ",
};

const V2C: Record<number, string> = {
  0x1161: "ㅏ",
  0x1162: "ㅐ",
  0x1163: "ㅑ",
  0x1164: "ㅒ",
  0x1165: "ㅓ",
  0x1166: "ㅔ",
  0x1167: "ㅕ",
  0x1168: "ㅖ",
  0x1169: "ㅗ",
  0x116a: "ㅘ",
  0x116b: "ㅙ",
  0x116c: "ㅚ",
  0x116d: "ㅛ",
  0x116e: "ㅜ",
  0x116f: "ㅝ",
  0x1170: "ㅞ",
  0x1171: "ㅟ",
  0x1172: "ㅠ",
  0x1173: "ㅡ",
  0x1174: "ㅢ",
  0x1175: "ㅣ",
};

const T2C: Record<number, string> = {
  0x11a8: "ㄱ",
  0x11a9: "ㄲ",
  0x11aa: "ㄳ",
  0x11ab: "ㄴ",
  0x11ac: "ㄵ",
  0x11ad: "ㄶ",
  0x11ae: "ㄷ",
  0x11af: "ㄹ",
  0x11b0: "ㄺ",
  0x11b1: "ㄻ",
  0x11b2: "ㄼ",
  0x11b3: "ㄽ",
  0x11b4: "ㄾ",
  0x11b5: "ㄿ",
  0x11b6: "ㅀ",
  0x11b7: "ㅁ",
  0x11b8: "ㅂ",
  0x11b9: "ㅄ",
  0x11ba: "ㅅ",
  0x11bb: "ㅆ",
  0x11bc: "ㅇ",
  0x11bd: "ㅈ",
  0x11be: "ㅊ",
  0x11bf: "ㅋ",
  0x11c0: "ㅌ",
  0x11c1: "ㅍ",
  0x11c2: "ㅎ",
};

function normalizeAndCompatText(s: string): string {
  const n = s.normalize("NFC");

  let changed = false;
  const out = Array.from(n).map((ch) => {
    const cp = ch.codePointAt(0)!;
    if (L2C[cp]) {
      changed = true;
      return L2C[cp];
    }
    if (V2C[cp]) {
      changed = true;
      return V2C[cp];
    }
    if (T2C[cp]) {
      changed = true;
      return T2C[cp];
    }
    return ch;
  });

  return changed ? out.join("") : n;
}

export function normalizeAndCompatNode(node: React.ReactNode): React.ReactNode {
  if (typeof node === "string") return normalizeAndCompatText(node);
  if (Array.isArray(node)) return node.map(normalizeAndCompatNode);
  return node;
}

export function normalizeKo(text: string): string {
  return text.normalize("NFC");
}

export function decodeUnicodeEscape(str: string): string {
  return str.replace(/\\u([\dA-F]{4})/gi, (_, g) => String.fromCharCode(parseInt(g, 16)));
}
