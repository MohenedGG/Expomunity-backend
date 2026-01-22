import mongoose from "mongoose";

const voteSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "User is required"],
        },
        project: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: [true, "Project is required"],
        },
        exhibition: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Exhibition",
            required: [true, "Exhibition is required"],
        },
        votedAt: {
            type: Date,
            default: Date.now,
        },
    },
    {
        timestamps: true,
    },
);

// Compound index to ensure one vote per user per exhibition
voteSchema.index({ exhibition: 1, user: 1 }, { unique: true });

// Index for counting votes per project
voteSchema.index({ project: 1 });

// Index for user's votes
voteSchema.index({ user: 1 });

// Static method to get vote count for a project
voteSchema.statics.getVoteCount = async function (projectId) {
    const count = await this.countDocuments({ project: projectId });
    return count;
};

// Static method to check if user voted in an exhibition
voteSchema.statics.hasUserVotedInExhibition = async function (
    exhibitionId,
    userId,
) {
    const vote = await this.findOne({ exhibition: exhibitionId, user: userId });
    return vote;
};

// Static method to check if user voted for a specific project
voteSchema.statics.hasUserVoted = async function (projectId, userId) {
    const vote = await this.findOne({ project: projectId, user: userId });
    return !!vote;
};

const Vote = mongoose.model("Vote", voteSchema);

export default Vote;
