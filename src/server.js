const app = require("./app");
const { env, validateServerEnv } = require("./config/env");

validateServerEnv();

app.listen(env.port, () => {
  console.log(`OmniAudit API running on http://localhost:${env.port}`);
});
