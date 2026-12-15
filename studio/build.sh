# This runs in the gallery output directory. Package the worker as a
# function so file:// users can load the compiler without an HTTP server.
set -euo pipefail
cp "$studio"/{studio.css,studio.js,inspect.js,daily.js,proof.js} .
cp "$studio/workbench.html" studio.html
{
  echo 'function studioWorker() {'
  cat "$engine/engine.js" "$studio"/{tree,map,worker}.js
  echo '}'
} > engine.js
node -e '
  const fs = require("node:fs")
  const licenses = fs.readFileSync(process.env.engine+"/licenses.txt","utf8")
    .replace("==== . ====", "==== libjxl ====")
    .replace("==== . ====", "==== libjxl authors ====")
  fs.writeFileSync("licenses.txt",licenses.replace(/[ \t]+$/gm,"").trimEnd()+"\n")
  const prints = {}
  const html = fs.readFileSync("index.html","utf8")
  for (const [,id,title] of html.matchAll(/<article id="([a-z0-9-]+)">[\s\S]*?<h2>(.*?)<\/h2>/g)) {
    prints[id] = {title,text:fs.readFileSync(id+".tree","utf8")}
  }
  console.log("const prints = "+JSON.stringify(prints))
' > prints.js
