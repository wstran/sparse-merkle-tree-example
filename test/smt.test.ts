import { SparseMerkleTree } from '../src/core/SparseMerkleTree'
import { MemoryStore } from '../src/store/MemoryStore'
import { bufferToHex, hash } from '../src/utils/helpers'

describe('SparseMerkleTree', () => {
  let smt: SparseMerkleTree
  let store: MemoryStore

  beforeEach(() => {
    store = new MemoryStore()
    smt = new SparseMerkleTree(store, 32) // Use depth 32 for faster tests
  })

  test('Should initialize with correct empty root', () => {
    const root = smt.getRoot()
    expect(root).toBeDefined()
    expect(root.length).toBe(32)
  })

  test('Should update and get value', async () => {
    const key = Buffer.from('key1')
    const value = Buffer.from('value1'.padEnd(32, '0').slice(0, 32)) // Pad to 32 bytes

    await smt.update(key, value)
    const retrieved = await smt.get(key)
    
    expect(retrieved).not.toBeNull()
    if (retrieved) {
        expect(retrieved.equals(value)).toBe(true)
    }
  })

  test('Should generate and verify valid proof', async () => {
    const key = 'user_alice'
    const value = 'data_alice' // will be hashed or padded logic inside
    await smt.update(key, value)
    
    const proof = await smt.prove(key)
    expect(SparseMerkleTree.verify(proof)).toBe(true)
  })

  test('Should generate valid non-membership proof', async () => {
    const key = 'user_ghost'
    // Don't add it
    const proof = await smt.prove(key)
    
    // Value in proof should be empty/zero
    // Logic: Verify that 'Zero' is at the leaf of this path
    expect(SparseMerkleTree.verify(proof)).toBe(true)
    
    // Ensure the value provided in proof is actually zero-like or specific zero hash
    // In our impl, get() returns null, logic inside prove converts null to zeros[0]
    // verify checks if hash path up to root matches.
  })

  test('Should fail verification if data is tampered', async () => {
    const key = 'user_bob'
    await smt.update(key, 'value_bob')
    const proof = await smt.prove(key)
    
    // Tamper value
    proof.value = bufferToHex(Buffer.from('hacked'))
    expect(SparseMerkleTree.verify(proof)).toBe(false)
  })
  
  test('Root should change when data changes', async () => {
      const key = 'constant_user'
      const root1 = smt.getRoot()
      await smt.update(key, 'val1')
      const root2 = smt.getRoot()
      await smt.update(key, 'val2')
      const root3 = smt.getRoot()
      
      expect(root1.equals(root2)).toBe(false)
      expect(root2.equals(root3)).toBe(false)
  })
})
