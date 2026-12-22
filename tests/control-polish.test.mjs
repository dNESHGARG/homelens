import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css=readFileSync(new URL("../clients/chatgpt/styles.css",import.meta.url),"utf8");

test("map overlay controls share compact sizes and host theme instead of white native buttons",()=>{
  assert.match(css,/\.real-map-controls \.real-map-action\{\s*height:var\(--control-compact-height\);min-height:var\(--control-compact-height\);min-width:var\(--control-icon-size\);[^}]+background:var\(--bg\);color:var\(--ink\)/);
  assert.match(css,/\.real-map-controls \.real-map-action:is\(\[aria-label\^="Zoom "\],\[aria-label\^="Pan "\]\)\{width:var\(--control-icon-size\);padding:0/);
  assert.match(css,/\.real-map-controls \.real-map-action:not\(\[aria-label\^="Zoom "\],\[aria-label\^="Pan "\]\)\{min-width:100px/);
});

test("card map toggle keeps stable width and selected property map stays contained in card layout",()=>{
  assert.match(css,/\.consumer-card-actions \.location-link\{flex:0 0 116px;min-width:0;max-width:50%;white-space:nowrap\}/);
  assert.match(css,/\.map-card-dock\{width:100%;min-width:0;max-width:100%;display:flow-root\}/);
  assert.match(css,/\.map-card-dock:empty\{display:none\}/);
  assert.match(css,/\.map-card-dock:not\(:empty\)\{margin:8px 0 4px\}/);
  assert.match(css,/\.map-card-dock \.location-panel\{[^}]*border:0;border-top:1px solid var\(--line\)/);
  assert.match(css,/#results\.ranked-explorer \.property-carousel\{align-items:flex-start\}/);
});

test("filter summary labels center when collapsed and evidence summaries keep native leading label alignment",()=>{
  assert.match(css,/\.consumer-filter-bar>details:not\(\[open\]\)>summary\{justify-content:center\}/);
  assert.match(css,/details>summary\{\s*display:flex;align-items:center;justify-content:flex-start/);
  assert.match(css,/details\[open\]>summary::before,[^\n]+rotate\(135deg\)/);
});

test("native select menus have inset centered theme-aware chevrons and accessible fallback",()=>{
  assert.match(css,/appearance:none;-webkit-appearance:none;\s*min-height:var\(--control-compact-height\);height:var\(--control-compact-height\)/);
  assert.match(css,/padding-block:0;padding-inline:12px 36px/);
  assert.match(css,/background-position:right 17px center,right 12px center/);
  assert.match(css,/background-size:5px 6px,5px 6px;background-repeat:no-repeat/);
  assert.match(css,/\.criteria-disclosure:not\(\.criteria-compact\) \.compact-evidence-row select\{\s*width:136px;min-width:0;max-width:100%/);
  assert.match(css,/appearance:auto;-webkit-appearance:auto;background-image:none/);
  assert.match(css,/select:focus-visible\{outline:2px solid var\(--accent\)/);
});

test("disclosure borders have interior spacing and diagnostics chevron aligns with title",()=>{
  assert.match(css,/\.consumer-filter-bar>details>summary\{[^}]*padding:8px 14px!important/);
  assert.match(css,/details>summary\{[^}]*padding:8px 12px/);
  assert.match(css,/\.research-hub-heading>\.helper\{margin:0;font-weight:400;line-height:1.4\}/);
  assert.match(css,/\.research-hub>summary::before,\.research-hub\[open\]>summary::before\{align-self:flex-start;margin-block-start:calc\(\(1.3em - 7px\)\/2\)\}/);
});
