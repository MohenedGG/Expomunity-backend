import corn from "node-cron";
import Exhibition from "../models/Exhibition.js";
import Project from "../models/Project.js";
import Vote from "../models/Vote.js";
import redis from "../config/redis.js";
import { deleteDirectory } from "../utils/fileUpload.js";

// Schedule the job to run daily at midnight Baghdad time
corn.schedule(
    "0 0 * * *",
    async () => {
        console.log("🧹 Cleanup job started");

        let statistics = {
            deletedExhibitions: 0,
            deletedProjects: 0,
            numberOfProjectsDeletedInExhibitions: [],
        };

        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

        const expiredExhibitions = await Exhibition.find({
            endDate: { $lt: oneWeekAgo },
        });

        for (const exhibition of expiredExhibitions) {
            try {
                // Delete project from database and Redis cache
                const projects = await Project.find({
                    exhibition: exhibition._id,
                });

                let numProjects = projects.length;
                statistics.deletedProjects += numProjects;
                statistics.deletedExhibitions += 1;
                statistics.numberOfProjectsDeletedInExhibitions.push({
                    exhibitionId: exhibition.name,
                    numProjectsDeleted: numProjects,
                });

                // Delete project from Redis cache and projects images
                await Promise.all(
                    projects.map(async (project) => {
                        await deleteDirectory(
                            `/assets/images/projects/${project._id}`,
                        );
                        await redis.del(`project:${project._id}`);
                    }),
                );

                // Delete projects from database
                await Project.deleteMany({ exhibition: exhibition._id });

                // Delete votes associated with the exhibition
                await Vote.deleteMany({ exhibition: exhibition._id });

                // Delete exhibition images
                await deleteDirectory(
                    `/assets/images/exhibitions/${exhibition._id}`,
                );

                // Delete exhibition from database and Redis cache
                await Exhibition.findByIdAndDelete(exhibition._id);
                await redis.del(`exhibition:${exhibition._id}`);

                console.log(
                    `[${new Date().toISOString()}] 🗑️ Deleted expired exhibition: ${exhibition.title} (ID: ${exhibition._id})`,
                );
            } catch (error) {
                console.error(
                    `[${new Date().toISOString()}] Failed to delete exhibition ${exhibition._id}: ${error.message}`,
                );
            }
        }
        console.log("🧹 Cleanup job completed, statistics:", statistics);
    },
    {
        // Run the job daily at midnight Baghdad time
        timezone: "Asia/Baghdad",
    },
);
