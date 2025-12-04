import keccak256 from 'keccak256'

export const hash = (data: Buffer): Buffer => {
  return keccak256(data)
}

export const hashPair = (left: Buffer, right: Buffer): Buffer => {
  return hash(Buffer.concat([left, right]))
}

export const toBuffer = (value: string | Buffer): Buffer => {
  if (Buffer.isBuffer(value)) return value
  if (typeof value === 'string') {
      if (value.startsWith('0x')) {
          return Buffer.from(value.slice(2), 'hex')
      }
      // Default to utf-8 for regular strings to avoid "val1" -> empty buffer issues
      return Buffer.from(value, 'utf-8')
  }
  throw new Error('Invalid input type for toBuffer')
}

export const bufferToHex = (buf: Buffer): string => {
  return '0x' + buf.toString('hex')
}

/**
 * Get the bit at a specific index from a buffer (Key).
 * Used to decide direction: 0 = Left, 1 = Right.
 */
export const getBit = (buffer: Buffer, index: number): number => {
  const byteIndex = Math.floor(index / 8)
  const bitIndex = 7 - (index % 8)
  if (byteIndex >= buffer.length) return 0
  return (buffer[byteIndex] >> bitIndex) & 1
}