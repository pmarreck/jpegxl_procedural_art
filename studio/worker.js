let ready
self.onmessage = async ({data}) => {
  try {
    ready ??= TreeEngine()
    const result = await compile(await ready, data.source, data.direct)
    self.postMessage(result, [result.bytes.buffer, result.rgba.buffer])
  } catch (error) {
    ready = undefined
    self.postMessage({ error: error.message || 'Compile failed' })
  }
}
