/**
 * Database Layer for Honesty Protocol
 * Enforces "One Row Per User" policy.
 * Stores a continuous appended list of proofs (blocks).
 */

const COLLECTION_NAME = 'honest_ledger_v1';

/**
 * Appends a new verified block to the user's ledger.
 * Ensures only one row exists per user.
 * @param {Object} block - The new block to append { input, hash, nonce, difficulty, timestamp, score_snapshot }
 */
export const appendToLedger = async (block) => {
    let username;
    try {
        const currentUser = await window.websim.getCurrentUser();
        username = currentUser.username;
    } catch (e) {
        console.warn("User not authenticated");
        return;
    }

    // 1. Fetch existing record(s) for this user
    const records = await window.room.collection(COLLECTION_NAME)
        .filter({ username: username })
        .getList();

    // 2. Handle Case: No Record (Create)
    if (records.length === 0) {
        await window.room.collection(COLLECTION_NAME).create({
            username: username,
            proofs: [block],
            last_updated: Date.now()
        });
        return;
    }

    // 3. Handle Case: Record Exists (Update)
    // We also handle cleanup if multiple rows somehow exist (Self-Repairing)
    const primaryRecord = records[0];
    let currentProofs = primaryRecord.proofs || [];
    
    // If duplicates exist, merge them (though we try to prevent this, it's safe to handle)
    if (records.length > 1) {
        for (let i = 1; i < records.length; i++) {
            const dup = records[i];
            if (dup.proofs && Array.isArray(dup.proofs)) {
                // We don't merge history blindly to avoid chaos, we just delete the duplicate
                // assuming the first one is the source of truth or has the lock
                await window.room.collection(COLLECTION_NAME).delete(dup.id);
            }
        }
    }

    // Append new block
    // We add a simple deduplication check just in case client retries
    const isDuplicate = currentProofs.some(p => p.hash === block.hash);
    
    if (!isDuplicate) {
        currentProofs.push(block);
        
        // Optimize: If list gets too long (e.g. > 500 messages), we might need to prune or archive
        // For now, we keep it simple as requested.
        
        await window.room.collection(COLLECTION_NAME).update(primaryRecord.id, {
            proofs: currentProofs,
            last_updated: Date.now()
        });
    }
};

export const getCollectionName = () => COLLECTION_NAME;