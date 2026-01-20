import mongoose from "mongoose";

const voteSchema = new mongoose.Schema(
    {
        User: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "User is required"],
        },
        Project: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: [true, "Project is required"],
        },
        Exhibition: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Exhibition",
            required: [true, "Exhibition is required"],
        },
        VotedAt: {
            type: Date,
            default: Date.now,
        },
    },
    {
        timestamps: true,
    },
);

// Compound index to ensure one vote per user per exhibition
voteSchema.index({ Exhibition: 1, User: 1 }, { unique: true });

// Index for counting votes per project
voteSchema.index({ Project: 1 });

// Index for user's votes
voteSchema.index({ User: 1 });

// Static method to get vote count for a project
voteSchema.statics.getVoteCount = async function (projectId) {
    const count = await this.countDocuments({ Project: projectId });
    return count;
};

// Static method to check if user voted in an exhibition
voteSchema.statics.hasUserVotedInExhibition = async function (exhibitionId, userId) {
    const vote = await this.findOne({ Exhibition: exhibitionId, User: userId });
    return vote;
};

// Static method to check if user voted for a specific project
voteSchema.statics.hasUserVoted = async function (projectId, userId) {
    const vote = await this.findOne({ Project: projectId, User: userId });
    return !!vote;
};

const Vote = mongoose.model("Vote", voteSchema);

export default Vote;
