import { IStore } from '../store/MemoryStore'
import { hash, hashPair, getBit, toBuffer, bufferToHex } from '../utils/helpers'

/**
 * Sparse Merkle Tree (SMT) Implementation.
 * 
 * Features:
 * - Fixed depth (default 256).
 * - Optimized Zero Hashes (pre-computed) for efficient empty branch hashing.
 * - Key-based deterministic positioning (Path determined by Key Hash).
 * - Support for Non-Membership Proofs.
 */
export class SparseMerkleTree {
  readonly depth: number
  readonly store: IStore
  private root: Buffer
  private zeros: Buffer[]

  /**
   * @param store - The storage interface (Memory, LevelDB, Redis, etc.)
   * @param depth - Tree depth (default: 256 for Keccak256/SHA256)
   * @param root - Initial root (optional). If not provided, uses the Empty Tree Root.
   */
  constructor(store: IStore, depth: number = 256, root?: Buffer) {
    this.depth = depth
    this.store = store
    this.zeros = this.computeZeros(depth)
    this.root = root || this.zeros[depth]
  }

  /**
   * Pre-computes hashes for empty branches at every level.
   * This optimization prevents hashing '0' values repeatedly during runtime.
   * 
   * zeros[0] = Hash(0) (Empty Leaf)
   * zeros[1] = Hash(zeros[0], zeros[0])
   * ...
   * zeros[256] = Root of an empty tree
   */
  private computeZeros(depth: number): Buffer[] {
    const zeros: Buffer[] = []
    // Level 0 zero (Empty Leaf - 32 bytes of zeros)
    zeros[0] = Buffer.alloc(32, 0) 
    
    for (let i = 1; i <= depth; i++) {
      zeros[i] = hashPair(zeros[i - 1], zeros[i - 1])
    }
    return zeros
  }

  /**
   * Returns the current Root Hash of the tree.
   */
  getRoot(): Buffer {
    return this.root
  }

  /**
   * Manually set the root (useful for syncing state or verifying historic roots).
   */
  setRoot(root: Buffer) {
    this.root = root
  }

  /**
   * Retrieves a value from the tree by its Key.
   * @param key - The unique key (string or Buffer).
   * @returns The value Buffer if found, or null if the key does not exist (is empty).
   */
  async get(key: string | Buffer): Promise<Buffer | null> {
    const keyBuf = toBuffer(key)
    const keyHash = hash(keyBuf) // The path is determined by the Hash of the Key
    
    let currentNode = this.root
    
    // Traverse from Root (Level 256) down to Leaf (Level 0)
    for (let i = this.depth - 1; i >= 0; i--) {
      // Optimization: If we hit a known Zero Hash, the subtree is empty.
      // No need to go further down.
      if (currentNode.equals(this.zeros[i + 1])) {
        return null 
      }

      // Determine direction: 0 = Left, 1 = Right
      const bit = getBit(keyHash, this.depth - 1 - i)
      const children = await this.store.get(currentNode)
      
      if (!children) {
        // This state implies the node should have children but storage missed it.
        // Treating as null/empty for safety.
        return null
      }

      const left = children.subarray(0, 32)
      const right = children.subarray(32, 64)

      currentNode = bit === 0 ? left : right
    }

    // If the leaf node is the Empty Leaf Hash, return null
    if (currentNode.equals(this.zeros[0])) {
      return null
    }

    return currentNode
  }

  /**
   * Updates or Inserts a Key-Value pair into the tree.
   * This operation calculates the new Root Hash.
   * 
   * @param key - The unique key.
   * @param value - The value to store. Pass `null` or empty Buffer to delete.
   * @returns The new Root Hash.
   */
  async update(key: string | Buffer, value: string | Buffer | null): Promise<Buffer> {
    const keyBuf = toBuffer(key)
    const keyHash = hash(keyBuf)
    
    const valBuf = value ? toBuffer(value) : this.zeros[0]
    
    // Standardize leaf value to 32 bytes. If input > 32 bytes, hash it.
    let leafValue = valBuf
    if (leafValue.length !== 32) {
        leafValue = hash(leafValue)
    }

    // Start recursive update from the Root
    this.root = await this.updateRecursive(this.root, keyHash, leafValue, this.depth - 1)
    return this.root
  }

  /**
   * Internal recursive function to reconstruct the path and calculate new hashes.
   */
  private async updateRecursive(currentNode: Buffer, keyHash: Buffer, value: Buffer, height: number): Promise<Buffer> {
    // Base case: Reached the Leaf level (Height -1 conceptual check, or strictly loop end)
    if (height < 0) {
      return value
    }

    const bit = getBit(keyHash, this.depth - 1 - height)
    
    let left: Buffer, right: Buffer

    // If current node is a Zero Hash, we expand it using pre-computed zeros
    if (currentNode.equals(this.zeros[height + 1])) {
      left = this.zeros[height]
      right = this.zeros[height]
    } else {
      const children = await this.store.get(currentNode)
      if (!children) {
         left = this.zeros[height]
         right = this.zeros[height]
      } else {
         left = children.subarray(0, 32)
         right = children.subarray(32, 64)
      }
    }

    // Recursively update the target child
    if (bit === 0) {
      left = await this.updateRecursive(left, keyHash, value, height - 1)
    } else {
      right = await this.updateRecursive(right, keyHash, value, height - 1)
    }

    // Hash the two children to create the new parent
    const newParent = hashPair(left, right)
    
    // Storage Optimization: Only store non-empty nodes.
    // If the new parent is an Empty Hash (e.g., both children were deleted), don't store it.
    if (!newParent.equals(this.zeros[height + 1])) {
      await this.store.set(newParent, Buffer.concat([left, right]))
    }

    return newParent
  }

  /**
   * Generates a Merkle Proof for a given Key.
   * 
   * - If Key exists: Returns a Membership Proof.
   * - If Key does NOT exist: Returns a Non-Membership Proof (proving the leaf is Zero).
   * 
   * @param key - The key to prove.
   */
  async prove(key: string | Buffer): Promise<{ root: string, key: string, value: string, siblings: string[] }> {
    const keyBuf = toBuffer(key)
    const keyHash = hash(keyBuf)
    const siblings: string[] = []
    
    let currentNode = this.root

    for (let i = this.depth - 1; i >= 0; i--) {
      const bit = getBit(keyHash, this.depth - 1 - i)
      
      let left: Buffer, right: Buffer
      
      if (currentNode.equals(this.zeros[i + 1])) {
        left = this.zeros[i]
        right = this.zeros[i]
      } else {
        const children = await this.store.get(currentNode)
        if (!children) {
            left = this.zeros[i]
            right = this.zeros[i]
        } else {
            left = children.subarray(0, 32)
            right = children.subarray(32, 64)
        }
      }

      // Add the *other* child (sibling) to the proof list
      if (bit === 0) {
        siblings.push(bufferToHex(right))
        currentNode = left
      } else {
        siblings.push(bufferToHex(left))
        currentNode = right
      }
    }
    
    // currentNode is now the Leaf Value (either the Data or Zero)
    return {
      root: bufferToHex(this.root),
      key: bufferToHex(keyBuf),
      value: bufferToHex(currentNode),
      siblings: siblings.reverse() // SMT proofs usually order siblings from bottom (leaf) to top (root)
    }
  }

  /**
   * Verifies a Merkle Proof (Stateless).
   * 
   * @param proof - The proof object containing root, key, value, and siblings.
   * @returns True if the proof is valid, False otherwise.
   */
  static verify(proof: { root: string, key: string, value: string, siblings: string[] }): boolean {
    const keyBuf = toBuffer(proof.key)
    const keyHash = hash(keyBuf)
    const valueBuf = toBuffer(proof.value)
    const siblings = proof.siblings.map(s => toBuffer(s))
    
    let currentNode = valueBuf
    
    // Reconstruct the Root Hash from the Leaf + Siblings
    for (let i = 0; i < siblings.length; i++) {
      const bit = getBit(keyHash, siblings.length - 1 - i) // Match bit index to level
      
      if (bit === 0) {
        // Current is Left, Sibling is Right
        currentNode = hashPair(currentNode, siblings[i])
      } else {
        // Current is Right, Sibling is Left
        currentNode = hashPair(siblings[i], currentNode)
      }
    }
    
    return bufferToHex(currentNode) === proof.root
  }
}