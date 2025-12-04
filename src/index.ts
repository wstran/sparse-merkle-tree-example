import { SparseMerkleTree } from './core/SparseMerkleTree'
import { MemoryStore } from './store/MemoryStore'
import { bufferToHex } from './utils/helpers'

async function main() {
  console.log('==========================================================')
  console.log('   Sparse Merkle Tree (SMT) Implementation Demo')
  console.log('==========================================================\n')

  // --- Initialization ---
  console.log('--- [Init] Initializing Tree (Depth: 256) ---')
  const store = new MemoryStore()
  const smt = new SparseMerkleTree(store, 256)
  
  const emptyRoot = smt.getRoot()
  console.log('✅ Initial Empty Root:', bufferToHex(emptyRoot))

  // --- 1. Add Data ---
  console.log('\n--- [Step 1] Inserting Data ---')
  
  // Insert User A
  const keyA = 'user_alice'
  const valueA = 'data_alice_v1'
  console.log(`> Inserting Key: "${keyA}", Value: "${valueA}"`)
  const root1 = await smt.update(keyA, valueA)
  console.log('✅ New Root (After Alice):', bufferToHex(root1))

  // Insert User B
  const keyB = 'user_bob'
  const valueB = 'data_bob_v1'
  console.log(`> Inserting Key: "${keyB}", Value: "${valueB}"`)
  const root2 = await smt.update(keyB, valueB)
  console.log('✅ New Root (After Bob):', bufferToHex(root2))

  // --- 2. Generate & Verify Proof (Membership) ---
  console.log('\n--- [Step 2] Proof of Membership (Alice) ---')
  console.log('> Generating proof for "user_alice"...')
  const proofA = await smt.prove(keyA)
  
  console.log('Proof Details:')
  console.log(` - Key: ${proofA.key}`)
  console.log(` - Value Hash: ${proofA.value}`)
  console.log(` - Siblings Count: ${proofA.siblings.length}`)
  
  const isValidA = SparseMerkleTree.verify(proofA)
  console.log(`🔍 Verification Result: ${isValidA ? 'PASSED ✅' : 'FAILED ❌'}`)

  // --- 3. Generate & Verify Proof (Non-Membership) ---
  console.log('\n--- [Step 3] Proof of Non-Membership (Charlie) ---')
  const keyC = 'user_charlie'
  console.log(`> Generating proof for "${keyC}" (Who does not exist in tree)...`)
  
  // SMT returns a proof showing the leaf at Charlie's position is ZERO
  const proofC = await smt.prove(keyC)
  
  console.log('Proof Details:')
  console.log(` - Key: ${proofC.key}`)
  console.log(` - Value Hash: ${proofC.value} (Should be Zero Hash)`)
  
  const isValidC = SparseMerkleTree.verify(proofC)
  console.log(`🔍 Verification Result: ${isValidC ? 'PASSED ✅' : 'FAILED ❌'}`)

  // --- 4. Data Consistency & Root Changes ---
  console.log('\n--- [Step 4] Consistency Check ---')
  console.log('> Updating "user_alice" to "data_alice_v2"...')
  await smt.update(keyA, 'data_alice_v2')
  const root3 = smt.getRoot()
  console.log('✅ New Root:', bufferToHex(root3))
  
  console.log('> Verifying OLD Proof of Alice against NEW Root...')
  // Manually attach the new root to the old proof to simulate a replay attack or stale data check
  proofA.root = bufferToHex(root3) 
  const isOldProofValid = SparseMerkleTree.verify(proofA)
  console.log(`🔍 Verification Result: ${isOldProofValid ? 'PASSED ❌ (Error)' : 'FAILED ✅ (Correct behavior)'}`)
  
  console.log('\n==========================================================')
  console.log('   Demo Completed Successfully')
  console.log('==========================================================')
}

main().catch(err => console.error(err))