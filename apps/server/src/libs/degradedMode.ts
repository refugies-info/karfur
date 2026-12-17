// Read at request time so it can be switched on Cloud Run without a deploy.
export const isDegradedMode = () => process.env.DEGRADED_MODE === "true";

export const OVERLOADED_ERROR_CODE = "SERVICE_OVERLOADED";
