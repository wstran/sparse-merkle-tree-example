# Sparse Merkle Tree (SMT) Implementation

A robust, production-ready implementation of a **Sparse Merkle Tree (SMT)** in TypeScript. This project demonstrates how to efficiently manage state, generate proofs of membership, and prove non-membership in a cryptographic tree structure with a fixed depth (256).

## 🌟 Features

*   **Fixed Depth (256):** Compatible with standard cryptographic hashing (Keccak256, SHA256).
*   **Zero Hash Optimization:** Pre-computes hashes of empty branches to eliminate redundant runtime calculations.
*   **Deterministic Positioning:** The location of a leaf is determined by the `Hash(Key)`, acting as a secure path map.
*   **Proof of Membership:** Standard Merkle proofs to verify data existence.
*   **Proof of Non-Membership:** Efficiently prove that a key *does not* exist in the tree (by proving the leaf is a `Zero Hash`).
*   **Storage Agnostic:** Includes an `IStore` interface, allowing easy swapping of the In-Memory store for LevelDB, Redis, or RocksDB.

## 🚀 Getting Started

### Prerequisites

*   Node.js (v16 or later)
*   npm

### Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/wstran/sparse-merkle-tree-example.git
cd sparse-merkle-tree-example
npm install
```

### Running the Demo

Execute the example script to see the SMT in action (Insert, Proof, Verify):

```bash
npm start
# OR
npx ts-node src/index.ts
```

### Running Tests

Run the comprehensive unit test suite:

```bash
npm test
```

## 📖 How It Works

### 1. Key-based Positioning
Unlike standard Merkle Trees where items are appended (Index 0, 1, 2...), an SMT uses the **Hash of the Key** to determine the leaf's position.
- **Key:** `user_alice`
- **Hash:** `0x1a4...` (Binary: `0 0 1 ...`)
- **Path:** Left -> Left -> Right ...

### 2. The "Sparse" Nature
A tree with depth 256 has $2^{256}$ leaves. It is impossible to store all of them.
- **Virtual Structure:** We imagine the tree is full.
- **Physical Storage:** We only store nodes that lead to non-empty leaves.
- **Zero Hashes:** If a subtree is empty, we use a pre-calculated "Zero Hash" for that level instead of computing it dynamically.

### 3. Non-Membership Proofs
To prove `user_bob` is NOT in the tree:
1. Calculate the path for `user_bob`.
2. Traverse the tree to that leaf.
3. If the leaf value is `Zero` (Empty), we generate a Merkle Proof for that `Zero` value.
4. The Verifier checks the proof. If valid, it confirms that "The value at Bob's address is Nothing", effectively proving non-existence.

## 🛠 Project Structure

```
sparse-merkle-tree-example/
├── src/
│   ├── core/
│   │   └── SparseMerkleTree.ts  # Main Logic (Insert, Update, Prove, Verify)
│   ├── store/
│   │   └── MemoryStore.ts       # In-memory storage implementation
│   ├── utils/
│   │   └── helpers.ts           # Hashing (Keccak256) & Bit manipulation
│   └── index.ts                 # Demo script
├── test/
│   └── smt.test.ts              # Unit Tests (Jest)
├── package.json
└── tsconfig.json
```

## 📜 License

This project is licensed under the MIT License.
