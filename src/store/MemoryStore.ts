export interface IStore {
  get(key: Buffer): Promise<Buffer | null>
  set(key: Buffer, value: Buffer): Promise<void>
  del(key: Buffer): Promise<void>
}

export class MemoryStore implements IStore {
  private _store: Map<string, Buffer>

  constructor() {
    this._store = new Map()
  }

  async get(key: Buffer): Promise<Buffer | null> {
    return this._store.get(key.toString('hex')) || null
  }

  async set(key: Buffer, value: Buffer): Promise<void> {
    this._store.set(key.toString('hex'), value)
  }

  async del(key: Buffer): Promise<void> {
    this._store.delete(key.toString('hex'))
  }
}
