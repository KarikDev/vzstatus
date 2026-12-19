import { registerWorkflows } from "@lovable.dev/workflows-sdk";
import { performanceCountdown } from "./performance-countdown";

export default registerWorkflows({ workflows: [performanceCountdown] });
