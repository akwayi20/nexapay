// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {NexaPayRouter} from "../src/NexaPayRouter.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";

/// @notice Minimal Foundry cheatcode surface, so tests need no external deps.
interface Vm {
    function prank(address msgSender) external;
    function warp(uint256 newTimestamp) external;
    function expectRevert(bytes4 revertData) external;
    function expectRevert(bytes calldata revertData) external;
}

/// @notice NexaPayRouter tests. Run: forge test -vvv
contract NexaPayRouterTest {
    Vm internal constant vm = Vm(0x7109709ECfa91a80626fF3989D68f67F5b1DD12D);

    MockUSDC internal usdc;
    NexaPayRouter internal router;

    address internal owner = address(0xA11CE);
    address internal feeRecipient = address(0xFEE5);
    address internal merchant = address(0xB0B);
    address internal payer = address(0xCAFE);
    address internal stranger = address(0xDEAD);

    uint256 internal constant FEE_BPS = 100; // 1%
    uint256 internal constant NOW = 1_800_000_000;

    function setUp() public {
        vm.warp(NOW);
        usdc = new MockUSDC();
        router = new NexaPayRouter(address(usdc), feeRecipient, FEE_BPS, owner);
        usdc.mint(payer, 1_000_000_000); // 1,000 mUSDC (6 decimals)
    }

    // --- assertion helpers (no forge-std) ---

    function assertEq(uint256 a, uint256 b, string memory label) internal pure {
        if (a != b) revert(string.concat("assertEq failed: ", label));
    }

    function assertEq(address a, address b, string memory label) internal pure {
        if (a != b) revert(string.concat("assertEq failed: ", label));
    }

    function assertTrue(bool condition, string memory label) internal pure {
        if (!condition) revert(string.concat("assertTrue failed: ", label));
    }

    function approveAndPay(bytes32 invoiceId, uint256 amount, uint256 expiry) internal {
        vm.prank(payer);
        usdc.approve(address(router), amount);
        vm.prank(payer);
        router.payInvoice(invoiceId, merchant, amount, expiry);
    }

    // --- happy path ---

    function test_PayInvoice_SplitsFeeAndForwardsImmediately() public {
        uint256 amount = 250_000_000; // 250 USDC
        approveAndPay(keccak256("invoice-1"), amount, NOW + 7 days);

        // 1% fee = 2.5 USDC, merchant keeps 247.5, router holds nothing.
        assertEq(usdc.balanceOf(merchant), 247_500_000, "merchant share");
        assertEq(usdc.balanceOf(feeRecipient), 2_500_000, "fee share");
        assertEq(usdc.balanceOf(address(router)), 0, "router is non-custodial");
        assertEq(usdc.balanceOf(payer), 1_000_000_000 - amount, "payer debited once");
        assertTrue(router.isPaid(keccak256("invoice-1")), "invoice marked paid");

        NexaPayRouter.Payment memory payment = router.getPayment(keccak256("invoice-1"));
        assertEq(payment.payer, payer, "receipt payer");
        assertEq(payment.merchant, merchant, "receipt merchant");
        assertEq(payment.amount, amount, "receipt amount");
        assertEq(payment.fee, 2_500_000, "receipt fee");
        assertEq(uint256(payment.paidAt), NOW, "receipt paidAt");
    }

    function test_QuoteFee_RoundsDownInMerchantFavour() public {
        (uint256 fee, uint256 merchantAmount) = router.quoteFee(999); // 0.000999 USDC
        assertEq(fee, 9, "fee floors");
        assertEq(merchantAmount, 990, "merchant remainder");
    }

    function test_PayInvoice_ZeroFeeForwardsEverything() public {
        vm.prank(owner);
        router.setFeeBps(0);
        approveAndPay(keccak256("invoice-free"), 100_000_000, NOW + 1 days);
        assertEq(usdc.balanceOf(merchant), 100_000_000, "full amount to merchant");
        assertEq(usdc.balanceOf(feeRecipient), 0, "no fee taken");
    }

    // --- invoice guards ---

    function test_PayInvoice_DuplicateReverts() public {
        bytes32 invoiceId = keccak256("invoice-dup");
        approveAndPay(invoiceId, 10_000_000, NOW + 1 days);

        vm.prank(payer);
        usdc.approve(address(router), 10_000_000);
        vm.expectRevert(abi.encodeWithSelector(NexaPayRouter.InvoiceAlreadyPaid.selector, invoiceId));
        vm.prank(payer);
        router.payInvoice(invoiceId, merchant, 10_000_000, NOW + 1 days);
    }

    function test_PayInvoice_ExpiredReverts() public {
        vm.expectRevert(
            abi.encodeWithSelector(NexaPayRouter.InvoiceExpired.selector, NOW - 1, NOW)
        );
        vm.prank(payer);
        router.payInvoice(keccak256("invoice-old"), merchant, 10_000_000, NOW - 1);
    }

    function test_PayInvoice_ZeroChecksRevert() public {
        vm.expectRevert(NexaPayRouter.ZeroInvoiceId.selector);
        router.payInvoice(bytes32(0), merchant, 10_000_000, NOW + 1 days);

        vm.expectRevert(NexaPayRouter.ZeroAddress.selector);
        router.payInvoice(keccak256("invoice-x"), address(0), 10_000_000, NOW + 1 days);

        vm.expectRevert(NexaPayRouter.ZeroAmount.selector);
        router.payInvoice(keccak256("invoice-y"), merchant, 0, NOW + 1 days);
    }

    function test_PayInvoice_InsufficientAllowanceReverts() public {
        // No approval at all: token transferFrom must fail and invoice stay unpaid.
        // First pull is the merchant share: 99 USDC minus the 1% fee.
        vm.expectRevert(
            abi.encodeWithSelector(MockUSDC.InsufficientAllowance.selector, 0, 98_010_000)
        );
        vm.prank(payer);
        router.payInvoice(keccak256("invoice-noallow"), merchant, 99_000_000, NOW + 1 days);
        assertTrue(!router.isPaid(keccak256("invoice-noallow")), "unpaid after revert");
    }

    function test_PayInvoice_InsufficientBalanceReverts() public {
        address broke = address(0xB12);
        vm.prank(broke);
        usdc.approve(address(router), 10_000_000);
        vm.expectRevert(abi.encodeWithSelector(MockUSDC.InsufficientBalance.selector, 0, 9_900_000));
        vm.prank(broke);
        router.payInvoice(keccak256("invoice-broke"), merchant, 10_000_000, NOW + 1 days);
    }

    // --- admin guards ---

    function test_FeeCap_EnforcedAtDeployAndUpdate() public {
        vm.expectRevert(abi.encodeWithSelector(NexaPayRouter.FeeTooHigh.selector, 501, 500));
        new NexaPayRouter(address(usdc), feeRecipient, 501, owner);

        vm.expectRevert(abi.encodeWithSelector(NexaPayRouter.FeeTooHigh.selector, 10_000, 500));
        vm.prank(owner);
        router.setFeeBps(10_000);

        vm.prank(owner);
        router.setFeeBps(500); // exactly at cap is allowed
        assertEq(router.feeBps(), 500, "fee at cap");
    }

    function test_Pause_BlocksPaymentsUntilUnpaused() public {
        vm.prank(owner);
        router.pause();

        vm.expectRevert(NexaPayRouter.ContractPaused.selector);
        vm.prank(payer);
        router.payInvoice(keccak256("invoice-paused"), merchant, 10_000_000, NOW + 1 days);

        vm.prank(owner);
        router.unpause();
        approveAndPay(keccak256("invoice-paused"), 10_000_000, NOW + 1 days);
        assertTrue(router.isPaid(keccak256("invoice-paused")), "pays after unpause");
    }

    function test_Admin_UnauthorizedReverts() public {
        vm.expectRevert(NexaPayRouter.NotOwner.selector);
        vm.prank(stranger);
        router.setFeeBps(50);

        vm.expectRevert(NexaPayRouter.NotOwner.selector);
        vm.prank(stranger);
        router.setFeeRecipient(stranger);

        vm.expectRevert(NexaPayRouter.NotOwner.selector);
        vm.prank(stranger);
        router.pause();

        vm.expectRevert(NexaPayRouter.NotOwner.selector);
        vm.prank(stranger);
        router.transferOwnership(stranger);
    }

    function test_Ownership_TwoStepTransfer() public {
        address newOwner = address(0x1234);
        vm.prank(owner);
        router.transferOwnership(newOwner);
        assertEq(router.owner(), owner, "owner unchanged until accept");

        vm.expectRevert(NexaPayRouter.NotPendingOwner.selector);
        vm.prank(stranger);
        router.acceptOwnership();

        vm.prank(newOwner);
        router.acceptOwnership();
        assertEq(router.owner(), newOwner, "owner after accept");
        assertEq(router.pendingOwner(), address(0), "pending cleared");
    }

    function test_Constructor_ZeroAddressesRevert() public {
        vm.expectRevert(NexaPayRouter.ZeroAddress.selector);
        new NexaPayRouter(address(0), feeRecipient, FEE_BPS, owner);

        vm.expectRevert(NexaPayRouter.ZeroAddress.selector);
        new NexaPayRouter(address(usdc), address(0), FEE_BPS, owner);

        vm.expectRevert(NexaPayRouter.ZeroAddress.selector);
        new NexaPayRouter(address(usdc), feeRecipient, FEE_BPS, address(0));
    }
}
