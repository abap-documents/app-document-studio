import {renameSync} from "node:fs";
renameSync("build/index.html","build/sap.html");
renameSync("build/tools.html","build/index.html");
