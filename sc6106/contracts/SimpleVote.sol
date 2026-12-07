// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/// @notice Extends the supplied vote.sol's counters to multiple polls and options.
contract SimpleVote {
    uint256 private constant SEPOLIA_CHAIN_ID = 11155111;

    struct Poll {
        string topic;
        string[] options;
        uint256[] counts;
        mapping(address => bool) voted;
    }

    Poll[] private polls;

    event PollCreated(uint256 indexed pollId);
    event VoteCast(uint256 indexed pollId, uint256 indexed optionIndex, address indexed voter);

    constructor() {
        require(block.chainid == SEPOLIA_CHAIN_ID, "Sepolia only");
        string[] memory options = new string[](2);
        options[0] = "Yes";
        options[1] = "No";
        _createPoll("SC6106 Demo Vote", options);
    }

    function createPoll(string calldata topic, string[] calldata options) external returns (uint256) {
        return _createPoll(topic, options);
    }

    function _createPoll(string memory topic, string[] memory options) private returns (uint256 pollId) {
        require(bytes(topic).length > 0 && bytes(topic).length <= 160, "Invalid topic length");
        require(options.length >= 2 && options.length <= 8, "Choose 2 to 8 options");

        pollId = polls.length;
        Poll storage poll = polls.push();
        poll.topic = topic;
        for (uint256 i = 0; i < options.length; i++) {
            require(bytes(options[i]).length > 0 && bytes(options[i]).length <= 80, "Invalid option length");
            poll.options.push(options[i]);
            poll.counts.push(0);
        }
        emit PollCreated(pollId);
    }

    function vote(uint256 pollId, uint256 optionIndex) external {
        Poll storage poll = polls[pollId];
        require(optionIndex < poll.options.length, "Invalid option");
        require(!poll.voted[msg.sender], "Wallet already voted");
        poll.voted[msg.sender] = true;
        poll.counts[optionIndex]++;
        emit VoteCast(pollId, optionIndex, msg.sender);
    }

    function pollCount() external view returns (uint256) {
        return polls.length;
    }

    function pollTopic(uint256 pollId) external view returns (string memory) {
        return polls[pollId].topic;
    }

    function results(uint256 pollId, address voter)
        external view returns (string[] memory options, uint256[] memory counts, bool voted)
    {
        Poll storage poll = polls[pollId];
        return (poll.options, poll.counts, poll.voted[voter]);
    }
}
