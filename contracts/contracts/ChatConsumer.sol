// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

import {FlapAIConsumerBase, IFlapAIProvider} from "./IFlapAIProvider.sol";

/// @notice On-chain chat consumer: forwards prompts to FlapAI Oracle.
///         Prompt and numOfChoices are built on the frontend for maximum flexibility.
contract ChatConsumer is FlapAIConsumerBase {
    // Model 0 = Gemini Flash (0.01 BNB)
    uint256 public constant MODEL_ID = 0;

    struct ChatRequest {
        address sender;
        uint8 numChoices;
        bool fulfilled;
        bool refunded;
    }

    uint256 public _lastRequestId;
    mapping(uint256 => ChatRequest) public requests;

    event ChatRequested(uint256 indexed requestId, address indexed sender, uint8 numChoices);
    event ChatFulfilled(uint256 indexed requestId, address indexed sender, uint8 choice);
    event ChatRefunded(uint256 indexed requestId, address indexed sender);

    function lastRequestId() public view override returns (uint256) {
        return _lastRequestId;
    }

    /// @notice Send a prompt to the AI oracle.
    /// @param prompt    Full prompt string (built by frontend).
    /// @param numChoices Number of choices the LLM can select from (1~255).
    function chat(string calldata prompt, uint8 numChoices) external payable {
        require(numChoices >= 1, "numChoices must be >= 1");

        IFlapAIProvider provider = IFlapAIProvider(_getFlapAIProvider());
        uint256 fee = provider.getModel(MODEL_ID).price;
        require(msg.value >= fee, "Insufficient fee");

        uint256 reqId = provider.reason{value: fee}(MODEL_ID, prompt, numChoices);

        requests[reqId] = ChatRequest({
            sender: msg.sender,
            numChoices: numChoices,
            fulfilled: false,
            refunded: false
        });
        _lastRequestId = reqId;

        uint256 excess = msg.value - fee;
        if (excess > 0) payable(msg.sender).transfer(excess);

        emit ChatRequested(reqId, msg.sender, numChoices);
    }

    function _fulfillReasoning(uint256 requestId, uint8 choice) internal override {
        requests[requestId].fulfilled = true;
        emit ChatFulfilled(requestId, requests[requestId].sender, choice);
    }

    function _onFlapAIRequestRefunded(uint256 requestId) internal override {
        requests[requestId].refunded = true;
        emit ChatRefunded(requestId, requests[requestId].sender);
    }
}
