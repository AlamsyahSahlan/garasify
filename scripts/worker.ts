import { muatEnv, pastikanEnvLocal } from "../src/server/env";

pastikanEnvLocal();
muatEnv();

import("../src/worker/main")
  .then(({ mulaiWorker }) => mulaiWorker())
  .catch((error) => {
    console.error("Pekerja latar berhenti karena galat:", error);
    process.exit(1);
  });
