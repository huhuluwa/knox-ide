// Build a single classic script: file: WKWebViews cannot use fetch to get a wasm file.
import {readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const pkg = 'node_modules/@micropython/micropython-webassembly-pyscript/'
const read = path => readFileSync(path, 'utf8')
let python = read(pkg + 'micropython.mjs')
function replaceOnce(a, b) {
  assert.equal(python.split(a).length, 2, 'Unexpected MicroPython loader version')
  python = python.replace(a, b)
}
replaceOnce('export default _createMicroPythonModule;export async function', 'async function')
replaceOnce('let Module={locateFile:', 'let Module={instantiateWasm:options.instantiateWasm,locateFile:')
python = python.replaceAll('import.meta.url', 'self.location.href')
const wasm = readFileSync(pkg + 'micropython.wasm')
assert(WebAssembly.validate(wasm))
const license = read('MicroPython-LICENSE.txt')
const built = [
  license.split("\n").map(line => "// " + line).join("\n"),
  '(() => {',
  'const mpCode = ' + JSON.stringify(python),
  'const mpBytes = ' + JSON.stringify(wasm.toString('base64')),
  read('engine.js'),
  '})()'
].join('\n')
new Script(built, {filename:'runner.js'})
new Script('(async function(){'+python+'})()', {filename:'worker-runtime.js'})
writeFileSync('runner.js', built)
console.log('Local runner', Buffer.byteLength(built), 'bytes')
