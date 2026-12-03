export function fuelDatabaseConfig(env:Record<string,string|undefined>=process.env, hostname?:string){
  const betaHost=env.ZIIPLY_BETA_GATE_HOST;
  const betaProduction=env.ZIIPLY_BETA_APP_GATE==='true' && Boolean(betaHost) && hostname===betaHost;
  const publicProduction=hostname==='ziiply.fi' || hostname==='www.ziiply.fi';
  const production=env.FUEL_PRODUCTION_ENABLED==='true' || publicProduction || betaProduction;
  const connection=production?env.FUEL_DATABASE_URL:env.TANKKAUS_TEST_DATABASE_URL;
  return {
    production,connection,
    expectedBranch:production?'br-lucky-fog-b1hwz641':'br-weathered-meadow-b1bwpzst',
  };
}
