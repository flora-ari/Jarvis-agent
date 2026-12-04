
/** Built-in-only source also runs inside the single-file packaged Main bundle. */ const FILE_LOG_RETENTION_WORKER_SOURCE = String.raw`
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, unlinkSync, writeSync } from 'node:fs'
import { parentPort, threadId, workerData } from 'node:worker_threads'

const { filePath, temporaryPath, cutoffTime, maxBytes, snapshot } = workerData

// Packed blocks keep only a size-bounded suffix of offsets, never all source strings.
const blocks = []
let head = 0
let selectedBytes = 0
let position = 0
let lineOffset = 0
let pending = []
let pendingBytes = 0
let createdOutput = false
let previousSource
const buffer = Buffer.alloc(64 * 1024)

const append = (offset, length) => {
  let block = blocks[blocks.length - 1]

  if (!block || block.end === 4096) {
    block = { offsets: new Float64Array(4096), lengths: new Uint32Array(4096), start: 0, end: 0 }
    blocks.push(block)
  }

  block.offsets[block.end] = offset
  block.lengths[block.end] = length
  block.end += 1
  selectedBytes += length

  while (selectedBytes > maxBytes && head < blocks.length) {
    const first = blocks[head]
    selectedBytes -= first.lengths[first.start]
    first.start += 1

    if (first.start === first.end) {
      blocks[head] = null
      head += 1
    }
  }

  if (head > 128) {
    blocks.splice(0, head)
    head = 0
  }
}

const inspect = (line, offset) => {
  let time

  try {
    time = JSON.parse(line.toString('utf8'))?.time
  } catch {
    return
  }

  if (typeof time !== 'number' || !Number.isFinite(time) || time < cutoffTime) {
    return
  }

  append(offset, line.length)
}

const scan = (file, size) => {
  while (position < size) {
    const length = readSync(file, buffer, 0, Math.min(buffer.length, size - position), position)

    if (!length) {
      throw new Error('Retained logs shrank during cleanup.')
    }

    let cursor = 0
    let newline = buffer.indexOf(10)

    while (newline >= 0 && newline < length) {
      const part = buffer.subarray(cursor, newline + 1)
      const lineLength = pendingBytes + part.length

      const line = pending.length ? Buffer.concat([...pending, part], lineLength) : part

      // Validate age and syntax before a large record can exclude older valid entries.
      inspect(line, lineOffset)

      lineOffset += lineLength
      pending = []
      pendingBytes = 0
      cursor = newline + 1
      newline = buffer.indexOf(10, cursor)
    }

    if (cursor < length) {
      const part = buffer.subarray(cursor, length)
      pendingBytes += part.length

      pending.push(Buffer.from(part))
    }

    position += length
  }
}

const writeCandidate = (file) => {
  if (createdOutput) {
    // Windows rejects reopening with O_TRUNC alone. Recreate without following links.
    unlinkSync(temporaryPath)
  }

  const output = openSync(
    temporaryPath,
    constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL,
    0o600,
  )

  createdOutput = true

  try {
    const copy = (start, end) => {
      let offset = start

      while (offset < end) {
        const count = readSync(file, buffer, 0, Math.min(buffer.length, end - offset), offset)

        if (!count) {
          throw new Error('Retained logs changed while copying.')
        }

        let written = 0

        while (written < count) {
          written += writeSync(output, buffer, written, count - written)
        }

        offset += count
      }
    }

    let start = -1
    let end = -1

    for (let blockIndex = head; blockIndex < blocks.length; blockIndex += 1) {
      const block = blocks[blockIndex]

      for (let index = block.start; index < block.end; index += 1) {
        const offset = block.offsets[index]
        const length = block.lengths[index]

        if (end === offset) {
          end += length
        } else {
          if (start >= 0) {
            copy(start, end)
          }

          start = offset
          end = offset + length
        }
      }
    }

    if (start >= 0) {
      copy(start, end)
    }
  } finally {
    closeSync(output)
  }
}

const prepareCandidate = (file, pathStat) => {
  const before = fstatSync(file)

  if (before.dev !== pathStat.dev || before.ino !== pathStat.ino ||
      (previousSource && (before.dev !== previousSource.dev || before.ino !== previousSource.ino))) {
    throw new Error('Retained log file changed before opening.')
  }

  if (before.size < position) {
    throw new Error('Retained logs shrank during cleanup.')
  }

  if (previousSource && before.size === position && before.mtimeMs !== previousSource.mtimeMs) {
    throw new Error('Retained logs were rewritten during cleanup.')
  }

  scan(file, before.size)

  const changed = selectedBytes !== before.size

  if (changed || snapshot) {
    writeCandidate(file)
  }

  const after = fstatSync(file)

  if (after.size < before.size || (after.size === before.size && after.mtimeMs !== before.mtimeMs)) {
    throw new Error('Retained logs were rewritten during cleanup.')
  }

  previousSource = { dev: before.dev, ino: before.ino, size: before.size, mtimeMs: before.mtimeMs }

  return {
    threadId,
    size: selectedBytes,
    changed,
    source: previousSource,
  }
}

const prepare = () => {
  const pathStat = lstatSync(filePath)

  if (!pathStat.isFile() || pathStat.isSymbolicLink()) {
    throw new Error('Unsafe retained log file.')
  }

  const file = openSync(filePath, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
  let candidate

  try {
    candidate = prepareCandidate(file, pathStat)
  } finally {
    // Windows cannot replace a log while this worker still has it open.
    closeSync(file)
  }

  parentPort.postMessage(candidate)
}

parentPort.on('message', prepare)
prepare()
`;

;

export { FILE_LOG_RETENTION_WORKER_SOURCE };
