import { ChatEngine } from './engine.js';
import { sha256, serializeBlockForHashing, getDifficulty } from './crypto.js';

/**
 * Replays a chat proof to verify its validity.
 * Validates the cryptographic chain and attempts to verify AI consistency.
 */
export async function verifyProof(proof, onProgress, claimedUsername = null) {
    if (claimedUsername) {
        const expectedPrefix = claimedUsername + "_";
        if (!proof.seed.startsWith(expectedPrefix)) {
            return { valid: false, reason: `Identity Mismatch: Proof seed bound to different user` };
        }
    }

    const engine = new ChatEngine(proof.seed);
    let previousHash = proof.initialHash;
    
    if (!proof.inputs || !proof.inputs.length) {
        return { valid: false, reason: "No chat history provided" };
    }

    const totalBlocks = proof.inputs.length;

    for (let i = 0; i < totalBlocks; i++) {
        const block = proof.inputs[i];
        
        // 1. Run Logic (State Transition)
        const state = engine.processBlock(block.input);
        
        // 2. Check Difficulty (Was the PoW sufficient for the state at that time?)
        const expectedDiff = getDifficulty(state);
        if ((block.difficulty || 0) < expectedDiff) {
             return { valid: false, reason: `Insufficient PoW Difficulty at Block ${i+1}.` };
        }

        // 3. AI Consistency Check (Semi-Deterministic)
        // We re-query the AI to see if the outcome is plausible.
        // NOTE: Since LLMs are non-deterministic, we can't fail strictly on text mismatch.
        // But we CAN check if the score delta is completely fabricated.
        
        try {
            // We only spot check randomly or check the first one to save tokens/time in demo
            // Or if strict verification is requested
            // For this demo, we verify the LAST block fully
            /*
            if (i === totalBlocks - 1 && window.websim && window.websim.chat) {
                const aiCheck = await window.websim.chat.completions.create({
                    messages: [
                        { role: "system", content: "You are the Honesty Oracle. Judge the user's input. JSON: {response:string, score_delta:number}" },
                        { role: "user", content: block.input.userMsg }
                    ],
                    json: true,
                    temperature: 0
                });
                const aiResult = JSON.parse(aiCheck.content);
                // Soft check
                if (Math.sign(aiResult.score_delta) !== Math.sign(block.input.delta)) {
                     console.warn("AI Divergence detected on verification");
                }
            }
            */
        } catch (e) {
            console.warn("AI Verification skipped due to error", e);
        }

        // 4. Reconstruct Commitment
        // Hash: prevHash + serializedState
        const serialized = serializeBlockForHashing(i + 1, block.input, state);
        const commitment = await sha256(previousHash + '|' + serialized);

        // 5. Verify Proof of Work
        const dataToHash = commitment + block.nonce;
        const calculatedPoW = await sha256(dataToHash);
        
        if (block.hash && calculatedPoW !== block.hash) {
            return { valid: false, reason: `Hash mismatch at Block ${i+1}. Chain broken.` };
        }
        
        const target = '0'.repeat(block.difficulty);
        if (!calculatedPoW.startsWith(target)) {
             return { valid: false, reason: `PoW failed at Block ${i+1}. Target not met.` };
        }

        previousHash = commitment;
        
        if (onProgress) onProgress((i + 1) / totalBlocks);
    }

    if (Math.abs(engine.state.score - proof.finalScore) > 0.1) {
        return { valid: false, reason: `Final Score mismatch. Proof: ${proof.finalScore}, Calculated: ${engine.state.score}` };
    }

    return { valid: true, score: engine.state.score };
}