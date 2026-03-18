// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

interface IFlapAIProvider {
    struct Model {
        string name;
        uint256 price;
        bool enabled;
    }

    enum RequestStatus { NONE, PENDING, FULFILLED, UNDELIVERED, REFUNDED }

    struct Request {
        address consumer;
        uint16 modelId;
        uint8 numOfChoices;
        uint64 timestamp;
        uint128 feePaid;
        RequestStatus status;
        uint8 choice;
        uint112 reserved;
    }

    struct RequestView {
        uint256 requestId;
        address consumer;
        uint16 modelId;
        uint8 numOfChoices;
        uint64 timestamp;
        uint128 feePaid;
        RequestStatus status;
        uint8 choice;
        string reasoningCid;
    }

    event FlapAIProviderRequestMade(
        uint256 requestId, address consumer, uint256 modelId,
        string prompt, uint8 numOfChoices, uint256 feePaid
    );
    event FlapAIProviderRequestFulfilled(
        uint256 requestId, address consumer, uint8 choice, string reasoningDetailsIpfsCid
    );
    event FlapAIProviderRequestUndelivered(
        uint256 requestId, address consumer, uint8 choice,
        string reasoningDetailsIpfsCid, bytes reason
    );
    event FlapAIProviderRequestRefunded(
        uint256 requestId, address consumer, uint256 refundAmount
    );

    function reason(uint256 modelId, string calldata prompt, uint8 numOfChoices)
        external payable returns (uint256 requestId);

    function getModel(uint256 modelId) external view returns (Model memory);
    function fulfillReasoning(uint256 requestId, uint8 choice, string calldata reasoningDetailsIpfsCid) external;
    function refundRequest(uint256 requestId) external;
    function getRequest(uint256 requestId) external view returns (RequestView memory);
    function getTotalRequests() external view returns (uint256);
    function getRequestsByConsumer(address consumer, uint256 offset, uint256 limit)
        external view returns (RequestView[] memory);
}

abstract contract FlapAIConsumerBase {
    error FlapAIConsumerOnlyProvider();
    error FlapAIConsumerUnsupportedChain(uint256 chainId);

    modifier onlyFlapAIProvider() {
        if (msg.sender != _getFlapAIProvider()) revert FlapAIConsumerOnlyProvider();
        _;
    }

    function _getFlapAIProvider() internal view virtual returns (address) {
        uint256 id = block.chainid;
        if (id == 56)  return 0xaEe3a7Ca6fe6b53f6c32a3e8407eC5A9dF8B7E39;
        if (id == 97)  return 0xFfddcE44e8cFf7703Fd85118524bfC8B2f70b744;
        revert FlapAIConsumerUnsupportedChain(id);
    }

    function lastRequestId() public view virtual returns (uint256);

    function fulfillReasoning(uint256 requestId, uint8 choice)
        external onlyFlapAIProvider
    {
        _fulfillReasoning(requestId, choice);
    }

    function onFlapAIRequestRefunded(uint256 requestId)
        external payable onlyFlapAIProvider
    {
        _onFlapAIRequestRefunded(requestId);
    }

    function _fulfillReasoning(uint256 requestId, uint8 choice) internal virtual;
    function _onFlapAIRequestRefunded(uint256 requestId) internal virtual;
}
