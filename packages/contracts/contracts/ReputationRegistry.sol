// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable2Step.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title ReputationRegistry
 * @notice On-chain reputation scoring for ProofOS users.
 *         Tracks cumulative reputation scores by wallet address.
 *         Scores are updated only by authorized verifiers when proofs are minted.
 */
contract ReputationRegistry is Ownable2Step, ReentrancyGuard {

    // ─── Storage ──────────────────────────────────────────────────────────────

    mapping(address => bool) public verifiers;
    mapping(address => uint256) public scores;
    mapping(address => uint256) public proofCounts;
    mapping(address => ScoreBreakdown) public breakdowns;
    mapping(address => ScoreEvent[]) public scoreHistory;

    // ─── Structs ──────────────────────────────────────────────────────────────

    enum ProofCategory {
        GITHUB,
        TASK,
        BOUNTY,
        CERTIFICATION
    }

    struct ScoreBreakdown {
        uint256 github;
        uint256 task;
        uint256 bounty;
        uint256 certification;
    }

    struct ScoreEvent {
        uint256 delta;
        bool positive;
        ProofCategory category;
        uint256 timestamp;
        string reason;
    }

    // ─── Events ───────────────────────────────────────────────────────────────

    event ScoreUpdated(
        address indexed user,
        uint256 oldScore,
        uint256 newScore,
        uint256 delta,
        bool positive,
        ProofCategory category
    );

    event VerifierUpdated(address indexed verifier, bool status);

    // ─── Errors ───────────────────────────────────────────────────────────────

    error ReputationRegistry__NotVerifier();
    error ReputationRegistry__InvalidAddress();
    error ReputationRegistry__ScoreUnderflow();

    // ─── Constructor ──────────────────────────────────────────────────────────

    constructor(address initialOwner) {
        _transferOwnership(initialOwner);
    }

    // ─── Admin ────────────────────────────────────────────────────────────────

    function setVerifier(address verifier, bool status) external onlyOwner {
        if (verifier == address(0)) revert ReputationRegistry__InvalidAddress();
        verifiers[verifier] = status;
        emit VerifierUpdated(verifier, status);
    }

    // ─── Score Management ─────────────────────────────────────────────────────

    /**
     * @notice Update reputation score for a user
     * @param user      Wallet to update
     * @param delta     Score change amount
     * @param positive  true = add, false = subtract
     * @param category  Category of the proof that caused this update
     * @param reason    Human-readable reason string
     */
    function updateScore(
        address user,
        uint256 delta,
        bool positive,
        ProofCategory category,
        string calldata reason
    ) external nonReentrant {
        if (!verifiers[msg.sender]) revert ReputationRegistry__NotVerifier();
        if (user == address(0)) revert ReputationRegistry__InvalidAddress();

        uint256 oldScore = scores[user];
        uint256 newScore;

        if (positive) {
            newScore = oldScore + delta;
            scores[user] = newScore;
            _addToBreakdown(user, delta, category);
        } else {
            if (delta > oldScore) revert ReputationRegistry__ScoreUnderflow();
            newScore = oldScore - delta;
            scores[user] = newScore;
        }

        proofCounts[user]++;

        scoreHistory[user].push(ScoreEvent({
            delta: delta,
            positive: positive,
            category: category,
            timestamp: block.timestamp,
            reason: reason
        }));

        emit ScoreUpdated(user, oldScore, newScore, delta, positive, category);
    }

    /**
     * @notice Batch update scores for multiple users (gas optimization)
     */
    function batchUpdateScores(
        address[] calldata users,
        uint256[] calldata deltas,
        bool[] calldata positives,
        ProofCategory[] calldata categories,
        string[] calldata reasons
    ) external nonReentrant {
        if (!verifiers[msg.sender]) revert ReputationRegistry__NotVerifier();
        require(
            users.length == deltas.length &&
            users.length == positives.length &&
            users.length == categories.length,
            "Array length mismatch"
        );

        for (uint256 i = 0; i < users.length; i++) {
            _updateScoreInternal(users[i], deltas[i], positives[i], categories[i], reasons[i]);
        }
    }

    function _updateScoreInternal(
        address user,
        uint256 delta,
        bool positive,
        ProofCategory category,
        string memory reason
    ) internal {
        uint256 oldScore = scores[user];
        uint256 newScore;

        if (positive) {
            newScore = oldScore + delta;
            scores[user] = newScore;
            _addToBreakdown(user, delta, category);
        } else {
            newScore = delta > oldScore ? 0 : oldScore - delta;
            scores[user] = newScore;
        }

        proofCounts[user]++;
        scoreHistory[user].push(ScoreEvent({
            delta: delta,
            positive: positive,
            category: category,
            timestamp: block.timestamp,
            reason: reason
        }));

        emit ScoreUpdated(user, oldScore, newScore, delta, positive, category);
    }

    function _addToBreakdown(address user, uint256 delta, ProofCategory category) internal {
        if (category == ProofCategory.GITHUB) {
            breakdowns[user].github += delta;
        } else if (category == ProofCategory.TASK) {
            breakdowns[user].task += delta;
        } else if (category == ProofCategory.BOUNTY) {
            breakdowns[user].bounty += delta;
        } else if (category == ProofCategory.CERTIFICATION) {
            breakdowns[user].certification += delta;
        }
    }

    // ─── View Functions ───────────────────────────────────────────────────────

    function getScore(address user) external view returns (uint256) {
        return scores[user];
    }

    function getBreakdown(address user) external view returns (ScoreBreakdown memory) {
        return breakdowns[user];
    }

    function getScoreHistory(address user) external view returns (ScoreEvent[] memory) {
        return scoreHistory[user];
    }

    /**
     * @notice Get reputation level 0-4 based on score
     *         0=Newcomer, 1=Contributor, 2=Builder, 3=Expert, 4=Legend
     */
    function getLevel(address user) external view returns (uint8) {
        uint256 score = scores[user];
        if (score >= 5000) return 4;
        if (score >= 1500) return 3;
        if (score >= 500) return 2;
        if (score >= 100) return 1;
        return 0;
    }
}
