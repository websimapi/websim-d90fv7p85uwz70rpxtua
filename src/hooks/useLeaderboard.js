import { useState, useEffect } from 'react';
import { verifyProof } from '../verifier.js';
import { getCollectionName } from '../db.js';

export const useLeaderboard = () => {
    const [allData, setAllData] = useState({});
    const [summaryList, setSummaryList] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchScores = async () => {
            try {
                if (!window.room) return;

                const records = await window.room.collection(getCollectionName()).getList();
                
                const grouped = {};

                records.forEach(record => {
                    const blocks = record.proofs || [];
                    if (blocks.length === 0) return;

                    // The last block contains the current state
                    const lastBlock = blocks[blocks.length - 1];
                    const currentScore = lastBlock.input.score_snapshot !== undefined 
                        ? lastBlock.input.score_snapshot 
                        : (lastBlock.score || 0);

                    // We construct a "Virtual Proof" which represents the entire history
                    const virtualProof = {
                        username: record.username,
                        initialHash: "TODO_GENESIS", // Verification would need genesis tracking
                        seed: record.username + "_v2", // Assuming standard seed
                        inputs: blocks,
                        finalScore: currentScore
                    };

                    const scoreItem = {
                        id: record.id,
                        username: record.username,
                        score: currentScore,
                        proof: virtualProof,
                        tickCount: blocks.length,
                        verifying: false,
                        verified_local: false,
                        timestamp: lastBlock.timestamp || 0
                    };

                    grouped[record.username] = {
                        username: record.username,
                        bestScore: currentScore,
                        scores: [scoreItem], // List of 1 item for now, as we merged history
                        avatarUrl: `https://images.websim.com/avatar/${record.username}`
                    };
                });

                const summary = Object.values(grouped).sort((a, b) => b.bestScore - a.bestScore);
                
                setAllData(grouped);
                setSummaryList(summary);
            } catch (e) {
                console.error("Failed to fetch leaderboard", e);
            } finally {
                setLoading(false);
            }
        };
        fetchScores();
    }, []);

    const verifyScore = async (scoreId, username) => {
        const userGroup = allData[username];
        if (!userGroup) return;

        const scoreIndex = userGroup.scores.findIndex(s => s.id === scoreId);
        if (scoreIndex === -1) return;

        setAllData(prev => {
            const u = { ...prev[username] };
            u.scores = [...u.scores];
            u.scores[scoreIndex] = { ...u.scores[scoreIndex], verifying: true };
            return { ...prev, [username]: u };
        });

        try {
            const record = userGroup.scores[scoreIndex];
            // Verify the chain
            const result = await verifyProof(record.proof, null, username);
            
            if (!result.valid) alert(`Verification Failed: ${result.reason}`);

            setAllData(prev => {
                const u = { ...prev[username] };
                u.scores = [...u.scores];
                u.scores[scoreIndex] = { 
                    ...u.scores[scoreIndex], 
                    verifying: false, 
                    verified_local: result.valid 
                };
                return { ...prev, [username]: u };
            });
        } catch (e) {
            console.error(e);
            setAllData(prev => {
                const u = { ...prev[username] };
                u.scores = [...u.scores];
                u.scores[scoreIndex] = { ...u.scores[scoreIndex], verifying: false };
                return { ...prev, [username]: u };
            });
        }
    };

    return { allData, summaryList, loading, verifyScore };
};