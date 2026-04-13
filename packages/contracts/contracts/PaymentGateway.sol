// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable2Step.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title PaymentGateway
 * @notice Handles employer payments for candidate verification and premium features.
 *         Employers pay ETH to unlock full verifiable profiles of candidates.
 *         Collected fees are split: 90% platform treasury, 10% candidate reward.
 */
contract PaymentGateway is Ownable2Step, ReentrancyGuard {

    // ─── Storage ──────────────────────────────────────────────────────────────

    uint256 public verificationFee;
    uint256 public platformFeePercent; // basis points (e.g., 9000 = 90%)

    address public treasury;

    mapping(address => mapping(address => bool)) public hasVerified; // employer => candidate => paid
    mapping(address => uint256) public candidateEarnings; // candidate earned ETH
    mapping(address => uint256) public employerSpend; // total ETH spent by employer

    uint256 public totalCollected;
    uint256 public totalVerifications;

    // ─── Events ───────────────────────────────────────────────────────────────

    event VerificationPaid(
        address indexed employer,
        address indexed candidate,
        uint256 amount,
        uint256 platformCut,
        uint256 candidateCut
    );

    event FundsWithdrawn(address indexed to, uint256 amount);
    event CandidateWithdraw(address indexed candidate, uint256 amount);
    event FeeUpdated(uint256 oldFee, uint256 newFee);
    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);

    // ─── Errors ───────────────────────────────────────────────────────────────

    error PaymentGateway__InsufficientFee(uint256 sent, uint256 required);
    error PaymentGateway__AlreadyVerified();
    error PaymentGateway__InvalidAddress();
    error PaymentGateway__NothingToWithdraw();
    error PaymentGateway__TransferFailed();

    // ─── Constructor ──────────────────────────────────────────────────────────

    constructor(
        address initialOwner,
        address _treasury,
        uint256 _verificationFee,
        uint256 _platformFeePercent
    ) {
        _transferOwnership(initialOwner);
        treasury = _treasury;
        verificationFee = _verificationFee;
        platformFeePercent = _platformFeePercent;
    }

    // ─── Payment Functions ────────────────────────────────────────────────────

    /**
     * @notice Employer pays to verify and unlock a candidate's full profile
     * @param candidate Wallet address of the candidate to verify
     */
    function payForVerification(address candidate) external payable nonReentrant {
        if (candidate == address(0)) revert PaymentGateway__InvalidAddress();
        if (msg.value < verificationFee) {
            revert PaymentGateway__InsufficientFee(msg.value, verificationFee);
        }
        if (hasVerified[msg.sender][candidate]) revert PaymentGateway__AlreadyVerified();

        hasVerified[msg.sender][candidate] = true;
        employerSpend[msg.sender] += msg.value;
        totalCollected += msg.value;
        totalVerifications++;

        // Split fees
        uint256 platformCut = (msg.value * platformFeePercent) / 10000;
        uint256 candidateCut = msg.value - platformCut;

        candidateEarnings[candidate] += candidateCut;

        // Transfer platform cut to treasury immediately
        (bool success, ) = treasury.call{value: platformCut}("");
        if (!success) revert PaymentGateway__TransferFailed();

        emit VerificationPaid(msg.sender, candidate, msg.value, platformCut, candidateCut);

        // Refund excess if overpaid
        uint256 excess = msg.value - verificationFee;
        if (excess > 0) {
            (bool refundSuccess, ) = msg.sender.call{value: excess}("");
            if (!refundSuccess) revert PaymentGateway__TransferFailed();
        }
    }

    /**
     * @notice Candidates withdraw their earned cut from verifications
     */
    function candidateWithdraw() external nonReentrant {
        uint256 amount = candidateEarnings[msg.sender];
        if (amount == 0) revert PaymentGateway__NothingToWithdraw();

        candidateEarnings[msg.sender] = 0;

        (bool success, ) = msg.sender.call{value: amount}("");
        if (!success) revert PaymentGateway__TransferFailed();

        emit CandidateWithdraw(msg.sender, amount);
    }

    /**
     * @notice Emergency withdraw by owner (should rarely be used)
     */
    function emergencyWithdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        if (balance == 0) revert PaymentGateway__NothingToWithdraw();

        (bool success, ) = owner().call{value: balance}("");
        if (!success) revert PaymentGateway__TransferFailed();

        emit FundsWithdrawn(owner(), balance);
    }

    // ─── Admin Functions ──────────────────────────────────────────────────────

    function setVerificationFee(uint256 newFee) external onlyOwner {
        emit FeeUpdated(verificationFee, newFee);
        verificationFee = newFee;
    }

    function setTreasury(address newTreasury) external onlyOwner {
        if (newTreasury == address(0)) revert PaymentGateway__InvalidAddress();
        emit TreasuryUpdated(treasury, newTreasury);
        treasury = newTreasury;
    }

    function setPlatformFeePercent(uint256 newPercent) external onlyOwner {
        require(newPercent <= 10000, "Cannot exceed 100%");
        platformFeePercent = newPercent;
    }

    // ─── View Functions ───────────────────────────────────────────────────────

    function checkVerified(address employer, address candidate) external view returns (bool) {
        return hasVerified[employer][candidate];
    }

    function getCandidateEarnings(address candidate) external view returns (uint256) {
        return candidateEarnings[candidate];
    }

    receive() external payable {}
}
