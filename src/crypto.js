/**
 * Cryptographic utilities for Honesty Protocol
 */

export async function sha256(message) {
    // Encode as UTF-8
    const msgBuffer = new TextEncoder().encode(message);
    // Hash the message
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    // Convert ArrayBuffer to hex string
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export function getDifficulty(state) {
    // Dynamic difficulty based on block height to simulate blockchain growth
    // For this demo, we keep it relatively low for UX
    // But if score is very low (dishonest), we increase difficulty (punishment)
    
    let difficulty = 2; // Base: '00'
    
    if (state.score < 30) difficulty = 3; // '000' - Harder for dishonest people
    if (state.score < 10) difficulty = 4; // '0000' - Punishment
    
    // Also increase slightly with chain length to prevent spam
    // if (state.transcript.length > 20) difficulty = Math.max(difficulty, 3);
    
    return difficulty;
}

// Serialize the chat block for hashing
export function serializeBlockForHashing(blockHeight, input, state) {
    // We hash the interaction content and the resulting score
    // Input contains: { userMsg, delta, reason }
    const userContent = input.userMsg || "";
    const reasoning = input.reason || "";

    return [
        blockHeight,
        userContent.substring(0, 64), // Hash content
        reasoning.substring(0, 64),
        input.delta,
        state.score
    ].join('|');
}

const workerCode = `
self.onmessage = async (e) => {
    const { id, prefix, difficulty } = e.data;
    const target = '0'.repeat(difficulty);
    let nonce = 0;
    
    const encoder = new TextEncoder();
    
    while (true) {
        // Simple mining loop
        const msg = prefix + nonce;
        const msgBuffer = encoder.encode(msg);
        const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        
        if (hash.startsWith(target)) {
            self.postMessage({ id, hash, nonce });
            break;
        }
        nonce++;
    }
};
`;

export function createMiningWorker() {
    const blob = new Blob([workerCode], { type: 'application/javascript' });
    return new Worker(URL.createObjectURL(blob));
}