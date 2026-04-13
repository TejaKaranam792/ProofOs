// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title ProofSBT
 * @notice Soulbound Token (SBT) representing verifiable proof of human work/skills.
 *         Tokens are NON-TRANSFERABLE — they are permanently bound to the issuer's address.
 */
contract ProofSBT is ERC721URIStorage, Ownable, ReentrancyGuard {
    using Counters for Counters.Counter;

    // ─── Storage ──────────────────────────────────────────────────────────────

    Counters.Counter private _tokenIdCounter;

    /// @notice Mapping of authorized verifiers (can call mint)
    mapping(address => bool) public verifiers;

    /// @notice Maps tokenId to the original minted address (soul binding)
    mapping(uint256 => address) public soulOf;

    /// @notice Maps wallet address to all their token IDs
    mapping(address => uint256[]) public tokensOf;

    /// @notice Maps tokenId to proof metadata struct
    mapping(uint256 => ProofData) public proofData;

    /// @notice Total proof count per address
    mapping(address => uint256) public proofCount;

    // ─── Structs ──────────────────────────────────────────────────────────────

    enum ProofType {
        GITHUB_PR,
        GITHUB_COMMIT,
        GITHUB_REPO,
        TASK_COMPLETION,
        BOUNTY,
        CERTIFICATION
    }

    struct ProofData {
        ProofType proofType;
        string title;
        string evidenceUrl;
        address verifier;
        uint256 reputationDelta;
        uint256 mintedAt;
        bool active;
    }

    // ─── Events ───────────────────────────────────────────────────────────────

    event ProofMinted(
        uint256 indexed tokenId,
        address indexed soul,
        ProofType proofType,
        string metadataURI,
        address indexed verifier,
        uint256 reputationDelta
    );

    event ProofRevoked(
        uint256 indexed tokenId,
        address indexed soul,
        address indexed revokedBy
    );

    event VerifierUpdated(
        address indexed verifier,
        bool status,
        address indexed updatedBy
    );

    // ─── Errors ───────────────────────────────────────────────────────────────

    error SoulboundToken__NotTransferable();
    error SoulboundToken__NotVerifier();
    error SoulboundToken__InvalidAddress();
    error SoulboundToken__TokenNotActive();
    error SoulboundToken__NotTokenOwner();

    // ─── Constructor ──────────────────────────────────────────────────────────

    constructor(address initialOwner)
        ERC721("ProofOS Soulbound Token", "PROOF")
    {
        _transferOwnership(initialOwner);
    }

    // ─── Modifiers ────────────────────────────────────────────────────────────

    modifier onlyVerifier() {
        if (!verifiers[msg.sender]) revert SoulboundToken__NotVerifier();
        _;
    }

    // ─── Admin Functions ──────────────────────────────────────────────────────

    function setVerifier(address verifier, bool status) external onlyOwner {
        if (verifier == address(0)) revert SoulboundToken__InvalidAddress();
        verifiers[verifier] = status;
        emit VerifierUpdated(verifier, status, msg.sender);
    }

    // ─── Mint ─────────────────────────────────────────────────────────────────

    function mint(
        address to,
        string calldata metadataURI,
        ProofType proofType,
        string calldata title,
        string calldata evidenceUrl,
        uint256 reputationDelta
    ) external onlyVerifier nonReentrant returns (uint256) {
        if (to == address(0)) revert SoulboundToken__InvalidAddress();

        _tokenIdCounter.increment();
        uint256 tokenId = _tokenIdCounter.current();

        _safeMint(to, tokenId);
        _setTokenURI(tokenId, metadataURI);

        soulOf[tokenId] = to;
        tokensOf[to].push(tokenId);
        proofCount[to]++;

        proofData[tokenId] = ProofData({
            proofType: proofType,
            title: title,
            evidenceUrl: evidenceUrl,
            verifier: msg.sender,
            reputationDelta: reputationDelta,
            mintedAt: block.timestamp,
            active: true
        });

        emit ProofMinted(tokenId, to, proofType, metadataURI, msg.sender, reputationDelta);

        return tokenId;
    }

    // ─── Revoke / Burn ───────────────────────────────────────────────────────

    function revokeProof(uint256 tokenId) external {
        if (!verifiers[msg.sender] && msg.sender != owner()) {
            revert SoulboundToken__NotVerifier();
        }
        if (!proofData[tokenId].active) revert SoulboundToken__TokenNotActive();

        proofData[tokenId].active = false;
        address soul = soulOf[tokenId];

        emit ProofRevoked(tokenId, soul, msg.sender);
    }

    function burnProof(uint256 tokenId) external {
        if (ownerOf(tokenId) != msg.sender) revert SoulboundToken__NotTokenOwner();
        proofData[tokenId].active = false;
        _burn(tokenId);
    }

    // ─── View Functions ───────────────────────────────────────────────────────

    function getTokensOf(address wallet) external view returns (uint256[] memory) {
        return tokensOf[wallet];
    }

    function getProofData(uint256 tokenId) external view returns (ProofData memory) {
        return proofData[tokenId];
    }

    function totalSupply() external view returns (uint256) {
        return _tokenIdCounter.current();
    }

    // ─── Soulbound: Block All Transfers ──────────────────────────────────────

    function _beforeTokenTransfer(
        address from,
        address to,
        uint256 tokenId,
        uint256 batchSize
    ) internal virtual override {
        super._beforeTokenTransfer(from, to, tokenId, batchSize);

        // Allow mint (from == 0) and burn (to == 0), block everything else
        if (from != address(0) && to != address(0)) {
            revert SoulboundToken__NotTransferable();
        }
    }

    function approve(address, uint256) public virtual override(ERC721, IERC721) {
        revert SoulboundToken__NotTransferable();
    }

    function setApprovalForAll(address, bool) public virtual override(ERC721, IERC721) {
        revert SoulboundToken__NotTransferable();
    }
}
