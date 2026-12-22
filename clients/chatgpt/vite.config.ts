import { readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const root = fileURLToPath(new URL(".", import.meta.url));
const widgetVersion:string=JSON.parse(readFileSync(new URL("../../plugins/homelens/plugin.json",import.meta.url),"utf8")).version;
export default defineConfig({
  root,
  define:{__HOMELENS_WIDGET_VERSION__:JSON.stringify(widgetVersion)},
  plugins: [{
    name:"homelens-widget-version",
    transformIndexHtml(html){return html.replace("<head>",'<head><meta name="homelens-widget-version" content="'+widgetVersion+'">');}
  },viteSingleFile()],
  build: {
    outDir: "../../dist/chatgpt",
    emptyOutDir: true,
    rollupOptions: { input: fileURLToPath(new URL("./index.html", import.meta.url)) }
  }
});
