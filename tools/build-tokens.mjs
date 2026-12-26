#!/usr/bin/env node
/**
 * Original token art for the creatures that had no picture of their own and shared their technique's icon (3.28).
 * Everything is drawn here with plain shapes: no characters or designs from the manga or the anime.
 * Style: the module's Sealed Ink. An ink disc (paper for creatures made of ink), a bone silhouette that breaks the ring,
 * and one accent colour per family. Transparent outside, 512 px, so it works with Foundry's own token ring too.
 *
 *   node tools/build-tokens.mjs            writes icons/tokens/*.svg
 *   node tools/build-tokens.mjs --check    fails if a file is missing or differs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { n, INK, BONE, SHADE, SEAL, GOLD, CE, RCT, VENOM, STEEL, MOSS, WOOD, mirror, turn, p, line, dot, star, frame } from "./icon-art.mjs";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "icons", "tokens");
/* ---- creatures ---- */
const foxHead = (x = "") => mirror(p("M129 92L106 88L68 34Q56 74 62 112Q62 144 92 172L129 210Z") + p("M74 54Q68 84 74 100L96 90Z", SEAL) + p("M129 210L104 184Q112 160 129 156Z", SHADE)
  + p("M78 128Q96 122 112 140Q92 146 78 128Z", INK) + line("M70 150L92 156M74 164L94 165", SEAL, 4)) + p("M118 192Q128 186 138 192L128 204Z", INK) + x;
const tail = "M128 150Q96 96 116 26Q128 6 134 4Q152 40 146 84Q142 122 128 150Z";
const feather = (x, y, len, a, fill = BONE) => `<g transform="translate(${x} ${y}) rotate(${a})">${p(`M0 -10Q${n(len * 0.7)} -17 ${len} 0Q${n(len * 0.7)} 13 0 10Z`, fill)}</g>`;
const wings = (fill, edge) => mirror([[-140, 74], [-156, 90], [-172, 101], [-188, 103], [-204, 101]].map(([a, len], i) => feather(112 - i * 3, 104 + (4 - i) * 11, len, -a, i % 2 ? edge : fill)).join(""));
const bug = (x, y, s, a) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${line("M-6 -12L-20 -20M-8 0L-24 0M-6 12L-20 22M6 -12L20 -20M8 0L24 0M6 12L20 22M-3 -20L-10 -32M3 -20L10 -32", BONE, 3.4)}
<ellipse cx="0" cy="4" rx="11" ry="17" fill="${BONE}"/>${dot(0, -16, 7, SHADE)}${line("M0 -10V20", INK, 2.6)}${dot(-5, 5, 2.6, VENOM)}${dot(5, 5, 2.6, VENOM)}</g>`;
const snakeHead = mirror(p("M129 34Q96 34 82 66Q50 78 54 116Q58 140 84 150L92 214Q110 232 129 232Z") + p("M129 128Q98 130 84 148L96 206Q112 222 129 222Z", "#3a1420")
  + p("M96 138Q108 134 114 136L104 188Z") + p("M68 98Q84 86 108 108Q86 120 68 98Z", INK) + p("M82 97Q88 95 94 102Q88 107 82 97Z", VENOM) + dot(118, 118, 3.4, INK) + line("M129 54L104 66L92 82M129 74L112 84", SHADE, 5));
const neck = `${line("M128 118C104 92 152 70 128 40", BONE, 19)}${line("M128 112C108 90 146 70 128 46", SHADE, 5, 'stroke-dasharray="3 9"')}${p("M128 6L110 30Q112 50 128 54Q144 50 146 30Z")}${dot(120, 34, 3.6, SEAL)}${dot(136, 34, 3.6, SEAL)}`;
const centipede = () => {
  const at = (t) => [128 + 58 * Math.sin(t * Math.PI * 2.1 - 0.3), 38 + 182 * t], body = [], legs = [];
  for (let i = 0; i <= 21; i++) {
    const [x, y] = at(i / 21), [x2, y2] = at(i / 21 + 0.01), a = Math.atan2(y2 - y, x2 - x) * 180 / Math.PI, r = 20 - i * 0.5;
    if (i) legs.push(`<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)})">${line(`M0 ${-r}Q-4 ${-r - 12} -13 ${-r - 19}M0 ${r}Q-4 ${r + 12} -13 ${r + 19}`, SEAL, 5)}</g>`);
    body.push(`<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)})"><ellipse rx="9" ry="${n(r)}" fill="${i % 2 ? BONE : SHADE}" stroke="${INK}" stroke-width="2.5"/></g>`);
  }
  const [x, y] = at(0);
  return legs.join("") + body.reverse().join("") + `<g transform="translate(${n(x)} ${n(y)}) rotate(-24)">${line("M-8 -12Q-20 -34 -40 -32M8 -12Q18 -34 40 -34", BONE, 4)}<circle r="20" fill="${BONE}"/>${dot(-8, -4, 5, SEAL)}${dot(8, -4, 5, SEAL)}</g>`;
};
const jelly = (body, rim) => mirror(line("M116 160Q96 190 112 214Q120 228 106 240M98 154Q70 178 78 204Q84 220 66 224M80 142Q50 154 50 178", BONE, 9)) + body + rim;
const joint = (x, y) => dot(x, y, 9, INK) + dot(x, y, 5, GOLD);

export const CREATURES = {
  "transfigured-creature": [CE, p("M70 58Q92 18 134 34Q176 16 196 62Q236 88 218 132Q236 178 196 200Q172 238 132 220Q88 240 66 200Q22 182 42 138Q22 96 70 58Z")
    + p("M70 58Q52 98 74 128Q58 170 66 200Q22 182 42 138Q22 96 70 58Z", SHADE) + dot(104, 92, 20, INK) + dot(108, 90, 9, CE) + dot(164, 76, 12, INK) + dot(166, 76, 5, CE) + dot(182, 122, 8, INK) + dot(183, 122, 3.4, CE)
    + p("M84 158Q128 138 184 164Q170 200 130 196Q96 194 84 158Z", "#3a1420") + [98, 120, 142, 163].map((x) => p(`M${x - 8} 153L${x} 172L${x + 9} 154Z`)).join("") + [108, 131, 153].map((x) => p(`M${x - 8} 194L${x} 177L${x + 8} 194Z`)).join("")
    + line("M128 36L122 60M116 44L134 50M206 146L190 152M196 140L200 158", INK, 4)],
  "love-hand": [SEAL, p("M88 238L82 178Q48 152 34 122Q30 106 44 106Q58 108 78 130L70 58Q70 42 83 42Q95 42 98 58L106 104L108 32Q110 16 123 16Q136 16 137 32L138 104L152 42Q156 28 168 30Q181 34 179 50L168 118L190 76Q198 64 209 70Q219 77 213 91Q196 134 184 172L176 238Z")
    + p("M131 204Q98 180 98 158Q98 142 113 142Q125 142 131 154Q137 142 149 142Q164 142 164 158Q164 180 131 204Z", SEAL) + line("M80 84L95 82M107 66L137 66M152 78L172 82M190 104L200 108", SHADE, 4)],
  "moon-dregs": [CE, jelly(p("M42 128Q42 44 128 40Q92 72 112 108Q138 146 208 122Q196 172 128 172Q48 172 42 128Z"), dot(84, 128, 10, INK) + dot(86, 126, 4.4, CE) + dot(122, 146, 8, INK) + dot(124, 145, 3.4, CE) + star(4, 20, 6, CE, 176, 72) + star(4, 11, 3.5, BONE, 204, 98))],
  "sun-dregs": [GOLD, jelly(turn(12, p("M118 60L128 22L138 60Z", GOLD), 0) + dot(128, 118, 62, INK) + p("M66 122A62 62 0 0 1 190 122Q184 172 128 172Q72 172 66 122Z"), dot(104, 126, 10, INK) + dot(106, 124, 4.4, GOLD) + dot(152, 126, 10, INK) + dot(154, 124, 4.4, GOLD) + line("M112 150Q128 160 144 150", INK, 5))],
  "fang-of-orochi": [VENOM, line("M172 214C92 236 52 190 96 164C140 140 206 152 192 108C182 78 146 84 128 96", BONE, 30) + line("M172 214C92 236 52 190 96 164C140 140 206 152 192 108C182 78 146 84 128 96", SHADE, 7, 'stroke-dasharray="4 13"')
    + p("M140 74Q104 48 66 66Q40 80 34 102L78 112Q122 126 142 106Z") + p("M36 104L54 104L45 146ZM66 109L82 112L73 142Z") + p("M84 76Q98 72 108 86Q92 92 84 76Z", INK) + dot(97, 82, 3.6, VENOM) + dot(52, 88, 3, INK) + line("M38 106L78 113Q116 124 138 108", INK, 3)],
  "head-of-orochi": [VENOM, snakeHead + line("M128 176V212M128 212L116 230M128 212L140 230", SEAL, 6)],
  "yamata-no-orochi": [VENOM, turn(8, neck, 0) + dot(128, 128, 42, BONE) + turn(8, line("M128 92V104", SHADE, 6), 22.5) + dot(128, 128, 21, INK) + star(4, 17, 6, VENOM)],
  "shikigami-companion": [SEAL, p("M128 16Q160 18 160 50Q160 68 146 78L232 88L226 136L172 130L198 236L142 226L128 176L114 226L58 236L84 130L30 136L24 88L110 78Q96 68 96 50Q96 18 128 16Z") + line("M96 170L92 226M160 170L164 226M44 92L42 128M212 92L214 128", SHADE, 4)
    + dot(116, 48, 5, INK) + dot(140, 48, 5, INK) + `<rect x="108" y="92" width="40" height="58" rx="3" fill="${SEAL}"/>` + line("M118 106H138M128 106V138M118 122H138M117 138L139 138", BONE, 5)],
  "insect-swarm": [VENOM, bug(128, 122, 1.75, -14) + bug(60, 74, 1.05, 48) + bug(196, 70, 1.1, -52) + bug(54, 158, 0.95, 118) + bug(206, 150, 1, 214) + bug(104, 210, 1.05, 172) + bug(168, 206, 0.9, 150) + bug(126, 36, 0.8, 8)],
  "ootheca": [VENOM, p("M128 16Q196 38 200 128Q198 214 128 242Q58 214 56 128Q60 38 128 16Z") + p("M128 16Q196 38 200 128Q198 214 128 242Q166 200 166 128Q164 54 128 16Z", SHADE)
    + [58, 86, 176, 204].map((y) => line(`M${n(128 - 68 * Math.sqrt(1 - ((y - 128) / 114) ** 2) + 5)} ${y}Q128 ${y + 16} ${n(128 + 68 * Math.sqrt(1 - ((y - 128) / 114) ** 2) - 5)} ${y}`, INK, 5)).join("")
    + p("M72 132Q128 88 184 132Q128 172 72 132Z", INK) + dot(128, 131, 17, VENOM) + p("M128 116Q137 131 128 146Q119 131 128 116Z", INK)],
  // 3.59: things with hit points of their own (scripts/jjk5e-props.mjs).
  "thing-regalia": [GOLD, line("M52 196Q28 128 64 66M204 196Q228 128 192 66", GOLD, 6, 'stroke-dasharray="4 14"') + p("M128 10L148 42V166H108V42Z") + p("M128 10L148 42V166H128Z", SHADE) + p("M76 160H180L168 180H88Z", GOLD) + p("M118 180H138V226H118Z", "#3a3340") + dot(128, 234, 11, SEAL) + line("M128 52V150", INK, 4)],
  "thing-aether": [CE, p("M128 26L216 74V174L128 226L40 174V74Z", INK) + p("M128 26L216 74L128 124L40 74Z", CE) + p("M40 74L128 124V226L40 174Z", "#4a3a78") + p("M216 74L128 124V226L216 174Z", "#6d59a8") + star(4, 34, 9, BONE, 128, 122) + dot(76, 142, 6, BONE) + dot(180, 158, 5, BONE)],
  "thing-wall": [SEAL, p("M34 62Q82 42 128 54Q176 40 222 62V204Q176 220 128 208Q82 222 34 204Z") + p("M34 168Q82 188 128 174Q176 188 222 168V204Q176 220 128 208Q82 222 34 204Z", SHADE) + [[78, 98, 1, -8], [174, 94, 0.95, 10], [126, 138, 1.15, 0], [66, 160, 0.8, 14], [188, 156, 0.85, -12]].map(([x, y, s, a]) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${dot(-13, -10, 6, INK) + dot(13, -10, 6, INK)}<ellipse cx="0" cy="14" rx="8" ry="13" fill="#3a1420"/>${line("M-22 -22Q-14 -26 -6 -20M22 -22Q14 -26 6 -20", INK, 3)}</g>`).join("") + line("M34 128Q50 122 54 134M222 122Q206 128 208 140M118 70Q128 78 138 70", SEAL, 5)],
  "thing-structure": ["paper", p("M56 228V92H48V48H72V66H92V48H116V66H140V48H164V66H184V48H208V92H200V228Z", INK) + p("M112 228V178Q112 156 128 156Q144 156 144 178V228Z", BONE) + p("M80 108H98V140H80ZM158 108H176V140H158Z", BONE) + line("M62 92H194M62 150H100M156 150H194M62 192H102M154 192H194", "#4a4450", 4) + dot(222, 212, 6, INK) + dot(34, 200, 5, INK)],
  "thing-projectile": [STEEL, `<g transform="rotate(45 128 128)">${line("M128 60V214", BONE, 11)}${p("M128 14L152 70L128 58L104 70Z", STEEL)}${p("M128 186L150 206V240L128 220L106 240V206Z", SEAL)}</g>` + line("M40 96L66 82M32 136L52 126M96 214L104 196", BONE, 5)],
  "thing-exit": ["paper", p("M52 24H204V232H52Z", INK) + p("M70 42H186V214H70Z", BONE) + p("M92 214V98Q128 58 164 98V214Z", INK) + p("M164 98V214L120 226V112Z", "#4a4450") + dot(132, 164, 5, GOLD) + line("M60 32L78 50M196 32L178 50", SHADE, 4) + dot(222, 224, 6, INK) + dot(34, 40, 5, INK)],
  "cursed-centipede": [SEAL, centipede()],
  "minor-star": [GOLD, star(4, 112, 30, BONE) + star(4, 52, 24, GOLD, 128, 128, -45) + dot(128, 128, 21, INK) + dot(128, 128, 9, GOLD) + `<ellipse cx="128" cy="128" rx="104" ry="32" fill="none" stroke="${GOLD}" stroke-width="5" transform="rotate(-24 128 128)" stroke-dasharray="210 40"/>` + dot(222, 82, 9, BONE)],
  "major-star": [GOLD, star(8, 122, 56, BONE) + star(8, 84, 50, GOLD, 128, 128, -67.5) + dot(128, 128, 48, INK) + `<ellipse cx="128" cy="128" rx="34" ry="20" fill="${BONE}"/>` + dot(128, 128, 13, INK) + dot(128, 128, 5.5, GOLD)
    + ["-24", "28"].map((a) => `<ellipse cx="128" cy="128" rx="116" ry="42" fill="none" stroke="${INK}" stroke-width="4" transform="rotate(${a} 128 128)"/>`).join("") + dot(234, 81, 10, SEAL) + dot(27, 74, 8, SEAL)],
  "kitsune": [SEAL, `<g transform="rotate(-46 128 160)">${p(tail, SHADE)}${p("M116 26Q128 6 134 4Q148 32 148 58Q130 46 112 58Z", SEAL)}</g><g transform="rotate(46 128 160)">${p(tail, SHADE)}${p("M116 26Q128 6 134 4Q148 32 148 58Q130 46 112 58Z", SEAL)}</g>` + `<g transform="translate(14 22) scale(.89)">${foxHead()}</g>`],
  "inari": [GOLD, Array.from({ length: 9 }, (_, i) => `<g transform="rotate(${-88 + i * 22} 128 150) translate(12.8 34) scale(.9 .77)">${p(tail, i % 2 ? BONE : SHADE)}${p("M116 26Q128 6 134 4Q148 32 148 58Q130 46 112 58Z", GOLD)}</g>`).join("") + `<g transform="translate(23 48) scale(.82)">${foxHead(star(4, 26, 8, GOLD, 128, 112))}</g>` + line("M96 226Q128 246 160 226", GOLD, 7) + dot(128, 238, 9, SEAL)],
  "ink-wolf": ["paper", mirror(p("M129 78L104 74L78 22Q58 56 62 92L38 112L56 122L36 146L60 150L48 176L76 176L98 210L129 238Z", INK) + p("M80 48Q70 72 74 90L94 80Z", "#4a4450") + p("M74 122L112 138Q92 152 74 122Z", SEAL) + line("M96 178L112 168M100 192L114 180", "#6d6675", 4)) + p("M112 186Q128 178 144 186L128 206Z", BONE)
    + dot(214, 200, 7, INK) + dot(228, 184, 4, INK) + dot(34, 66, 5, INK) + dot(204, 222, 4, INK) + dot(46, 206, 6, INK)],
  "ink-crow": ["paper", wings(INK, "#2b2731") + p("M128 34Q150 44 148 76L152 150L142 190L156 236L128 214L100 236L114 190L104 150L108 76Q106 44 128 34Z", INK) + p("M118 40L128 6L138 40Z", "#4a4450") + dot(116, 56, 5, SEAL) + dot(140, 56, 5, SEAL) + line("M128 86V178M118 104L128 116L138 104M118 132L128 144L138 132", "#6d6675", 4) + dot(44, 196, 6, INK) + dot(214, 206, 8, INK) + dot(196, 222, 4, INK)],
  "cursed-crow": [CE, p("M160 74L250 108Q214 124 164 126Z", GOLD) + line("M168 104L236 110", INK, 4) + p("M176 122Q160 146 162 176Q168 214 196 236Q120 252 72 214Q32 176 40 118L22 108L48 96L38 78L64 78Q84 40 126 42Q166 46 180 84Q184 106 176 122Z", INK, 'stroke="#efe6d6"')
    + p("M40 118Q32 176 72 214Q120 252 196 236Q112 220 88 160Q80 134 82 112Z", "#37304a") + dot(134, 92, 22, CE) + dot(134, 92, 12, INK) + dot(139, 87, 4, BONE) + line("M112 156L126 170M104 178L122 194M130 150L142 162M126 200L144 214", CE, 5)],
  "wooden-puppet": [WOOD, mirror(p("M129 30Q74 32 68 96Q66 156 96 188L129 206Z", WOOD) + line("M84 82Q76 128 96 164M104 56Q90 92 98 116M129 48Q112 62 114 84", "#7c5432", 4) + p("M82 106L114 104L112 124Q96 132 84 122Z", INK) + dot(100, 114, 5, GOLD) + line("M108 176L108 200", INK, 5) + p("M70 214L129 200V240Q88 242 70 214Z", SHADE) + joint(84, 210) + line("M62 40L84 60", BONE, 3))
    + `<rect x="106" y="166" width="44" height="13" rx="2" fill="${INK}"/>` + line("M128 6V32M62 40V6M194 40V6", BONE, 3) + p("M122 128L134 128L138 150H118Z", "#7c5432")],
  "stone-puppet": [MOSS, p("M66 40L112 22L176 30L212 74L206 150L214 214L150 236L60 226L42 160L48 86Z") + p("M176 30L212 74L206 150L214 214L150 236L170 160L160 80Z", SHADE) + p("M66 108L116 114L112 138L72 134ZM140 114L190 106L186 134L144 138Z", INK) + dot(94, 124, 6, MOSS) + dot(163, 123, 6, MOSS)
    + `<path d="M84 176H172V198H84Z" fill="${INK}"/>` + line("M106 176V198M128 176V198M150 176V198", BONE, 4) + line("M112 24L104 52L122 70L112 92M206 150L184 156L190 172M50 176L68 166", INK, 5) + p("M58 226Q48 204 62 192Q70 206 86 204Q92 218 110 232Z", MOSS) + p("M176 30Q190 24 204 62Q186 66 176 52Z", MOSS)],
  "iron-puppet": [STEEL, mirror(p("M129 22Q58 28 52 116L58 180L92 222L129 232Z", STEEL) + p("M129 22Q58 28 52 116L58 180L76 202Q66 120 92 66Q106 40 129 34Z", "#66788c") + p("M129 106H70L78 132H129Z", INK) + p("M82 113H112L108 124H86Z", SEAL) + dot(70, 160, 5, INK) + dot(82, 186, 5, INK) + dot(82, 74, 5, INK) + line("M100 160V204M114 160V212", INK, 6)) + p("M118 14H138L142 104H114Z", BONE) + p("M120 132H136L134 152H122Z", BONE)],
  "modern-metal-puppet": [RCT, p("M172 48L196 4L188 60Z", STEEL) + p("M70 70L108 34H164L206 84L200 164L160 226H98L56 164Z") + p("M164 34L206 84L200 164L160 226H140L164 150Z", SHADE) + p("M60 100L206 88L202 132L58 138Z", INK) + dot(158, 112, 22, STEEL) + dot(158, 112, 14, INK) + dot(158, 112, 7, RCT) + line("M76 122H122", RCT, 6) + dot(134, 119, 4, RCT)
    + line("M98 160L122 226M158 160L142 226M108 34L114 86", INK, 4) + line("M112 176H146M116 192H142M120 208H138", INK, 6) + p("M40 118L60 108V152L40 144Z", STEEL) + dot(72, 156, 4, INK) + dot(188, 150, 4, INK)]
};

export const TOKENS = Object.fromEntries(Object.entries(CREATURES).map(([name, [accent, art]]) => [name, frame(accent, art, name.replaceAll("-", " "))]));
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check"), bad = [];
  if (!check) fs.mkdirSync(OUT, { recursive: true });
  for (const [name, svg] of Object.entries(TOKENS)) {
    const file = path.join(OUT, `${name}.svg`);
    if (!check) fs.writeFileSync(file, svg);
    else if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== svg) bad.push(name);
  }
  if (bad.length) { console.error(`tokens out of date: ${bad.join(", ")} (run node tools/build-tokens.mjs)`); process.exit(1); }
  console.log(`${Object.keys(TOKENS).length} tokens ${check ? "checked" : "written"}`);
}
