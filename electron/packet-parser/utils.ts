export function readUInt8Array(buf: Buffer, offset: number, count: number): number[] {
  const result: number[] = []
  for (let i = 0; i < count; i++) {
    result.push(buf.readUInt8(offset + i))
  }
  return result
}

export function readInt8Array(buf: Buffer, offset: number, count: number): number[] {
  const result: number[] = []
  for (let i = 0; i < count; i++) {
    result.push(buf.readInt8(offset + i))
  }
  return result
}

export function readUInt16Array(buf: Buffer, offset: number, count: number): number[] {
  const result: number[] = []
  for (let i = 0; i < count; i++) {
    result.push(buf.readUInt16LE(offset + i * 2))
  }
  return result
}

export function readInt16Array(buf: Buffer, offset: number, count: number): number[] {
  const result: number[] = []
  for (let i = 0; i < count; i++) {
    result.push(buf.readInt16LE(offset + i * 2))
  }
  return result
}

export function readFloatArray(buf: Buffer, offset: number, count: number): number[] {
  const result: number[] = []
  for (let i = 0; i < count; i++) {
    result.push(buf.readFloatLE(offset + i * 4))
  }
  return result
}

export function normalizeDir(value: number): number {
  return value / 32767.0
}

export function readString(buf: Buffer, offset: number, maxLen: number): string {
  const end = buf.indexOf(0, offset)
  const actualEnd = end === -1 ? offset + maxLen : end
  return buf.toString('utf8', offset, Math.min(actualEnd, offset + maxLen)).trim()
}
