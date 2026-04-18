import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
    initializeTestEnvironment,
    RulesTestEnvironment,
} from "@firebase/rules-unit-testing";

const projectRoot = resolve(__dirname, "../../..");

const firestoreRulesPath = resolve(projectRoot, "firestore.rules");
const storageRulesPath = resolve(projectRoot, "storage.rules");

export const PROJECT_ID = "demo-chat-app-rules-test";

export const createTestEnv = async (): Promise<RulesTestEnvironment> => {
    return initializeTestEnvironment({
        projectId: PROJECT_ID,
        hub: process.env.FIREBASE_EMULATOR_HUB
            ? {
                  host: process.env.FIREBASE_EMULATOR_HUB.split(":")[0] ?? "127.0.0.1",
                  port: Number(
                      process.env.FIREBASE_EMULATOR_HUB.split(":")[1] ?? 4400,
                  ),
              }
            : undefined,
        firestore: {
            rules: readFileSync(firestoreRulesPath, "utf8"),
        },
        storage: {
            rules: readFileSync(storageRulesPath, "utf8"),
        },
    });
};
