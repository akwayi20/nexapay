// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {NexaPayRouter} from "../src/NexaPayRouter.sol";

/// @notice Minimal Foundry script cheatcodes, so deployment needs no external deps.
interface Vm {
    function envOr(string calldata name, address defaultValue) external view returns (address);
    function envOr(string calldata name, uint256 defaultValue) external view returns (uint256);
    function envAddress(string calldata name) external view returns (address);
    function startBroadcast() external;
    function stopBroadcast() external;
}

/// @title Deploy NexaPayRouter to Base Sepolia ONLY.
/// @notice Prepared for Akwayi Gilles to run and sign himself. Nothing in this
///         repo deploys automatically. The chain-id guard makes an accidental
///         mainnet deployment revert instead of broadcasting.
/// @dev Required env (public addresses only, never a private key):
///        FEE_RECIPIENT  wallet receiving the platform fee
///        OWNER          admin wallet (pause / fee config)
///      Optional env:
///        USDC_ADDRESS   defaults to Base Sepolia test USDC
///        FEE_BPS        defaults to 100 (1%), hard-capped at 500 in-contract
///      Example (signing via a Foundry keystore account Gilles creates):
///        FEE_RECIPIENT=0x... OWNER=0x... forge script script/Deploy.s.sol \
///          --rpc-url https://sepolia.base.org --account <keystore-name> --broadcast
contract Deploy {
    Vm internal constant vm = Vm(0x7109709ECfa91a80626fF3989D68f67F5b1DD12D);

    uint256 internal constant BASE_SEPOLIA_CHAIN_ID = 84532;
    address internal constant BASE_SEPOLIA_USDC = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;

    error WrongChain(uint256 chainId);

    function run() external returns (NexaPayRouter router) {
        if (block.chainid != BASE_SEPOLIA_CHAIN_ID) revert WrongChain(block.chainid);

        address usdc = vm.envOr("USDC_ADDRESS", BASE_SEPOLIA_USDC);
        uint256 feeBps = vm.envOr("FEE_BPS", uint256(100));
        address feeRecipient = vm.envAddress("FEE_RECIPIENT");
        address owner = vm.envAddress("OWNER");

        vm.startBroadcast();
        router = new NexaPayRouter(usdc, feeRecipient, feeBps, owner);
        vm.stopBroadcast();
    }
}
